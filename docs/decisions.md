# Décisions d'architecture

Ce document trace les décisions techniques structurantes prises pendant
le développement du projet, au fur et à mesure de l'avancement des
tickets. Chaque décision suit le gabarit ci-dessous.

## Gabarit

## ADR-NNN : <titre de la décision>

**Date** : AAAA-MM-JJ
**Ticket** : #N

### Contexte

Quel problème fallait-il résoudre ? Quelles contraintes s'appliquaient ?

### Décision

Quel choix a été retenu ?

### Alternatives envisagées

Quelles autres options ont été considérées, et pourquoi n'ont-elles pas
été retenues ?

### Conséquences

Quels sont les impacts, positifs et négatifs, de ce choix sur la suite
du projet ?

---

## ADR-001 : publication Kafka non bloquante pour la réponse HTTP

**Date** : 2026-12-25
**Ticket** : #6

### Contexte

La création d'une candidature et chaque changement de statut doivent
déclencher la publication d'un événement `application.status.changed`
sur Kafka, consommé plus tard par le worker de statistiques. Le broker
Kafka est un composant d'infrastructure séparé qui peut être
indisponible (redémarrage, panne réseau) indépendamment de l'API et de
sa base de données.

### Décision

Les erreurs de publication (connexion ou envoi) sont interceptées et
journalisées dans `KafkaStatusChangedProducer`, sans jamais être
propagées à l'appelant. La création ou la mise à jour d'une
candidature réussit donc même si Kafka est indisponible au moment de
l'appel. Vérifié manuellement en coupant le broker Kafka pendant une
création : la requête `POST /candidatures` répond toujours `201` et
l'erreur de connexion est journalisée.

### Alternatives envisagées

- Bloquer la réponse HTTP tant que l'événement n'est pas confirmé
  publié (rejeté : couple la disponibilité de l'API de gestion des
  candidatures à celle de Kafka, pour un besoin — les statistiques —
  qui n'a pas besoin d'être temps réel).
- Mettre en place une outbox transactionnelle (table d'événements en
  attente, republiée par un processus séparé) pour garantir l'envoi
  même après un redémarrage de l'API (écarté pour ce projet : ajoute
  une complexité et une infrastructure supplémentaires non demandées
  par le périmètre fonctionnel).

### Conséquences

- Un événement peut être perdu si Kafka est indisponible au moment
  précis de la publication : c'est une limite assumée et documentée
  (voir `docs/issues/`), acceptable car les statistiques du worker
  sont une fonctionnalité annexe, pas le cœur métier du suivi de
  candidatures.
- L'historique des statuts en base (table `statuts_historique`, ticket
  #5) reste la source de vérité pour l'utilisateur final, même en cas
  de perte d'un événement Kafka.

## ADR-002 : idempotence du worker par table de déduplication

**Date** : 2026-12-25
**Ticket** : #11

### Contexte

Kafka garantit une livraison *at-least-once* : après un redémarrage du
worker survenu après le traitement d'un message mais avant le commit
de son offset, ce message (et éventuellement ceux qui le suivent) est
redistribué et retraité. Le worker consomme les événements par
partition dans l'ordre, avec un commit manuel après chaque traitement
réussi, donc les redistributions possibles sont des séquences
contiguës de messages déjà vus, pas un message isolé pris au hasard.

### Décision

Chaque événement est identifié par son `correlationId` (généré par
l'API à la publication). Avant d'appliquer un événement à l'état
dérivé du worker, celui-ci tente un
`INSERT ... ON CONFLICT (correlation_id) DO NOTHING` dans une table
`evenements_traites`. Si la ligne existait déjà (`rowcount == 0`),
l'événement est un doublon et n'est pas réappliqué. Sinon, l'état
dérivé (`candidature_etats`) est mis à jour dans la même transaction,
garantissant que le marqueur de déduplication et l'effet de
l'événement sont toujours cohérents entre eux.

Vérifié par test (`worker/tests/test_processing.py`) : un événement
rejoué deux fois ne modifie l'état dérivé qu'une fois, et un événement
périmé rejoué après qu'un événement plus récent a fait progresser le
statut ne fait pas régresser cet état. Vérifié aussi de bout en bout
avec un vrai broker Kafka (production du même message deux fois,
redémarrage du worker après un arrêt brutal) : aucune perte ni
duplication constatée.

### Alternatives envisagées

- Upsert « dernière écriture gagne » directement sur l'état dérivé,
  sans table de déduplication séparée (rejeté : plus fragile à
  raisonner et à tester dans le cas général, car la cohérence dépend
  alors de la forme exacte de chaque champ dérivé plutôt que d'une
  vérification unique et explicite par identifiant d'événement).

### Conséquences

- Chaque événement correctement traité laisse une ligne permanente
  dans `evenements_traites` : volume négligeable ici (un événement par
  création ou changement de statut de candidature), mais à surveiller
  si le volume d'événements devait croître significativement
  (purge éventuelle à envisager, non nécessaire pour ce projet).
- Un message qui échoue à la désérialisation ou à la validation
  pydantic (JSON invalide, schéma non respecté) est journalisé puis
  ignoré — son offset est tout de même commité. Choix assumé par
  simplicité plutôt qu'une file de messages en échec dédiée : un
  message invalide reste visible dans les logs structurés du worker,
  mais n'est jamais retraité automatiquement.

## ADR-003 : formule du taux de réponse et du délai moyen

**Date** : 2026-12-25
**Ticket** : #12

### Contexte

Le worker doit calculer deux statistiques à partir des événements
`application.status.changed` : un taux de réponse et un délai moyen
avant première réponse. Le statut `envoyee` représente l'état initial
d'une candidature (aucun retour de l'entreprise) ; tous les autres
statuts (`relance`, `entretien`, `refus`, `offre`) représentent une
situation où la candidature a progressé au-delà de ce point de départ.

### Décision

- **Taux de réponse** : proportion de candidatures dont le statut
  *actuel* n'est plus `envoyee`, sur l'ensemble des candidatures
  connues. Calculé sur l'état courant (`candidature_etats`), pas sur
  un comptage d'événements — une candidature qui est passée par
  plusieurs statuts ne compte qu'une fois.
- **Délai moyen avant première réponse** : moyenne, en jours, du délai
  entre la date de création d'une candidature et sa première
  transition hors de `envoyee`, pour les seules candidatures ayant
  connu une telle transition. Une candidature créée directement avec
  un statut autre que `envoyee` compte dans le taux de réponse, mais
  n'a pas de délai calculable (pas de transition observée).
- Les deux statistiques valent `None` (pas 0) quand elles ne sont pas
  calculables (aucune candidature pour le taux, aucune réponse reçue
  pour le délai), afin de ne pas laisser croire à un taux ou un délai
  réellement nul.

Vérifié par test (`worker/tests/test_stats.py`) sur des cas nominaux
(plusieurs candidatures, délais différents) et limites (aucune
candidature, aucune réponse, candidature créée directement avec un
statut de réponse).

### Alternatives envisagées

- Compter les transitions plutôt que l'état courant pour le taux de
  réponse (écarté : une candidature avec plusieurs changements de
  statut serait comptée plusieurs fois, biaisant le taux à la hausse).

### Conséquences

- Le taux de réponse et le délai moyen sont recalculés par simple
  lecture de `candidature_etats` : aucun recalcul ne nécessite de
  rejouer l'historique complet des événements.

---

## ADR-004 : mesure du lag Kafka par watermark interrogé à chaque message

**Date** : 2026-12-26
**Ticket** : #22

### Contexte

Le dashboard et les règles d'alerte Prometheus (ticket #22) doivent
pouvoir détecter un lag Kafka anormal côté worker. Jusqu'ici, le
worker n'exposait qu'un compteur de messages consommés
(`worker_messages_consommes_total`), insuffisant pour distinguer un
simple ralentissement du trafic d'un retard de consommation réel.

### Décision

Ajouter une jauge `worker_kafka_consumer_lag_messages` (par
partition), mise à jour après chaque message traité et commité :
lag = high watermark de la partition − (offset traité + 1), jamais
négatif. Le watermark est interrogé via
`Consumer.get_watermark_offsets(..., cached=False)` à chaque
message plutôt qu'à intervalle régulier.

### Alternatives envisagées

- Rafraîchir le watermark toutes les N secondes via un minuteur
  séparé plutôt qu'à chaque message : écarté pour l'instant, par
  simplicité (pas de minuteur ni d'état supplémentaire à gérer) — le
  débit attendu de cette application rend l'aller-retour broker
  supplémentaire par message négligeable. À revoir si le débit réel
  constaté en production rend ce coût significatif.
- Utiliser un exporter Kafka dédié (type `kafka-exporter`) lisant les
  offsets committés sur le broker : écarté pour ce ticket, car cela
  ajoute un composant d'infrastructure supplémentaire hors du
  périmètre défini (dashboard et règles à partir des métriques déjà
  exposées par l'API et le worker).

### Conséquences

- Le lag est désormais mesurable par partition et exploitable pour
  une alerte Prometheus dédiée.
- Chaque message traité coûte un appel réseau supplémentaire au
  broker ; acceptable au volume actuel, à surveiller si le débit
  augmente significativement.

Les décisions suivantes seront ajoutées au fil des tickets (choix
d'hébergement, etc.).
