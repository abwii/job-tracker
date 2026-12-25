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

Les décisions suivantes seront ajoutées au fil des tickets (stratégie
d'idempotence du worker, formule du taux de réponse, choix
d'hébergement, etc.).
