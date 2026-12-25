# worker

Worker Python consommant de façon idempotente les événements Kafka
`application.status.changed` et calculant les statistiques de
candidatures (taux de réponse, délai moyen avant première réponse).

## Démarrage local

Prérequis : Python 3.12+.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"

cp .env.example .env   # ajuster les valeurs si besoin
python -m worker.main
```

Le worker lit sa configuration (Kafka, PostgreSQL, niveau de log)
depuis les variables d'environnement, et journalise une ligne JSON
structurée au démarrage avec le contexte de configuration effectif
(hors mots de passe), puis se met à consommer le topic
`application.status.changed` en continu.

Le calcul des statistiques (taux de réponse, délai moyen avant
première réponse) est implémenté dans un ticket suivant.

## Modèle d'événement

`worker.events.StatusChangedEvent` (pydantic) valide les messages reçus
sur le topic `application.status.changed`, avec le même schéma que
celui publié par l'API (`api/src/kafka/status-changed-event.interface.ts`) :
`correlationId`, `candidatureId`, `ancienStatut`, `nouveauStatut`,
`horodatage`. Un payload invalide (statut hors enum, champ manquant,
horodatage malformé) est journalisé et ignoré (voir
`docs/issues/README.md`) plutôt que de bloquer la consommation.

## Consommation idempotente

`worker.consumer.KafkaStatusChangedConsumer` consomme avec commit
manuel des offsets, après traitement réussi de chaque message.
`worker.processing.traiter_evenement` applique chaque événement de
façon idempotente via une table de déduplication par `correlation_id`
(voir ADR-002 dans `docs/decisions.md`) : un événement rejoué après un
redémarrage du worker n'est jamais réappliqué à l'état dérivé
(`candidature_etats`).

## Tests

```bash
cp .env.test.example .env.test   # base de données dédiée aux tests
pytest
```

Les tests d'idempotence (`tests/test_processing.py`) nécessitent
PostgreSQL démarré (`docker-compose.yml`, profil `dev`) et une base de
données de test dédiée, distincte de celle du développement (les
tests vident les tables du worker à chaque exécution).

## Qualité

```bash
ruff check src tests
ruff format src tests
```
