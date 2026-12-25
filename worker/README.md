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
(hors mots de passe).

La consommation effective des événements Kafka et le calcul des
statistiques sont implémentés dans les tickets suivants.

## Modèle d'événement

`worker.events.StatusChangedEvent` (pydantic) valide les messages reçus
sur le topic `application.status.changed`, avec le même schéma que
celui publié par l'API (`api/src/kafka/status-changed-event.interface.ts`) :
`correlationId`, `candidatureId`, `ancienStatut`, `nouveauStatut`,
`horodatage`. Un payload invalide (statut hors enum, champ manquant,
horodatage malformé) est rejeté par pydantic avec un message détaillé.

## Qualité

```bash
ruff check src
ruff format src
```
