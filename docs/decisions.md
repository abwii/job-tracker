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

Les décisions suivantes seront ajoutées au fil des tickets (formule du
taux de réponse, choix d'hébergement, etc.).
