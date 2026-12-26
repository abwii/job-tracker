# Suivi de candidatures

[![CI](https://github.com/abwii/job-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/abwii/job-tracker/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![NestJS](https://img.shields.io/badge/NestJS-E0234E?logo=nestjs&logoColor=white)
![Vue 3](https://img.shields.io/badge/Vue_3-4FC08D?logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white)
![Kafka](https://img.shields.io/badge/Kafka-231F20?logo=apachekafka&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Kubernetes](https://img.shields.io/badge/Kubernetes-326CE5?logo=kubernetes&logoColor=white)
![Terraform](https://img.shields.io/badge/Terraform-7B42BC?logo=terraform&logoColor=white)
![Prometheus](https://img.shields.io/badge/Prometheus-E6522C?logo=prometheus&logoColor=white)
![Grafana](https://img.shields.io/badge/Grafana-F46800?logo=grafana&logoColor=white)

Application de suivi de candidatures d'emploi : création et suivi des
candidatures, historique des changements de statut, et calcul de
statistiques (taux de réponse, délai moyen avant première réponse) à
partir d'un flux d'événements.

Le projet est organisé en monorepo, chaque composant étant autonome et
testable indépendamment, et vérifié contre de vraies infrastructures à
chaque étape plutôt que par simple relecture de code (voir la section
« Démarche d'ingénierie et revue » plus bas).

## Architecture

```mermaid
flowchart LR
    User((Utilisateur)) -->|HTTP| Front["Front Vue 3<br/>(S3 + CloudFront)"]
    Front -->|HTTP/JSON| API["API NestJS<br/>(Kubernetes)"]
    API -->|TypeORM| DB[(PostgreSQL)]
    API -->|produit| Kafka{{Kafka}}
    Kafka -->|consomme| Worker["Worker Python<br/>(Kubernetes)"]
    Worker -->|état dérivé| DB
    API -->|/metrics| Prometheus[(Prometheus)]
    Worker -->|/metrics| Prometheus
    Prometheus --> Grafana["Dashboard Grafana"]
```

## Sommaire

| Dossier | Contenu |
| --- | --- |
| `api/` | API NestJS/TypeScript : CRUD des candidatures, historique de statut, publication d'événements Kafka, métriques Prometheus, documentation OpenAPI. |
| `front/` | Application Vue 3 / TypeScript : liste avec recherche et filtres, détail avec historique, formulaire de création/édition, suppression avec confirmation. |
| `worker/` | Worker Python consommant les événements Kafka de façon idempotente et calculant les statistiques de candidatures. |
| `infra/terraform/` | Modules Terraform pour l'hébergement statique du front (S3 + CloudFront). |
| `infra/k8s/` | Manifests Kubernetes pour le déploiement de l'API, du worker et du front, testés avec `kind`. |
| `infra/ansible/` | Playbook de préparation d'un hôte Linux. |
| `observability/prometheus/` | Configuration de scrape et règles d'alerte Prometheus. |
| `observability/grafana/` | Dashboard Grafana de suivi applicatif. |
| `.github/workflows/` | Intégration continue (`ci.yml`) et publication de release (`release.yml`). |
| `docs/decisions.md` | Journal des décisions d'architecture (ADR). |
| `docs/issues/` | Limites connues et points non couverts, avec justification. |
| `docker-compose.yml` | Orchestration locale de l'infrastructure (PostgreSQL, Kafka). |

## Démarrage local

Prérequis : Docker et Docker Compose, Node.js 22+, Python 3.12+.

### 1. Infrastructure (PostgreSQL, Kafka)

```bash
cp .env.example .env   # ajuster les valeurs si besoin
docker compose --profile dev up -d --wait
```

Démarre PostgreSQL et Kafka (mode KRaft, sans Zookeeper), et crée le
topic `application.status.changed`.

### 2. API

```bash
cd api
cp .env.example .env   # ajuster les valeurs si besoin (doit correspondre au .env racine)
npm install
npm run migration:run  # indispensable : la base démarre sans schéma, voir docs/decisions.md (ADR-005)
npm run start:dev
```

L'API démarre sur `http://localhost:3000`. Documentation interactive
sur `GET /api/docs`, endpoint de santé sur `GET /health`.

### 3. Worker

Dans un autre terminal :

```bash
cd worker
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env   # ajuster les valeurs si besoin
python -m worker.main
```

Le worker crée son propre schéma au démarrage (voir ADR-007), se met à
consommer les événements de l'API, et expose ses métriques sur
`http://localhost:9100/metrics`.

### 4. Front

Dans un autre terminal :

```bash
cd front
npm install
cp .env.example .env   # ajuster VITE_API_BASE_URL si besoin
npm run dev
```

Application accessible sur `http://localhost:5173`.

### Vérifier que tout fonctionne

Créer une candidature depuis le front, puis changer son statut :
l'historique de statut doit apparaître sur sa page de détail, et le
worker doit journaliser la réception de l'événement et la mise à jour
de ses statistiques (`taux de réponse`, `délai moyen`) dans son
terminal.

## Tests

Chaque composant a ses propres instructions détaillées dans son
README (`api/README.md`, `front/README.md`, `worker/README.md`).
Résumé :

```bash
# api : tests unitaires et d'intégration (Jest), aucune infrastructure requise
cd api && npm test

# worker : pytest, nécessite PostgreSQL (profil dev) et une base de test dédiée
# (à créer une fois : docker compose exec postgres createdb -U job_tracker job_tracker_test)
cd worker && cp .env.test.example .env.test && pytest

# front : tests end-to-end (Cypress), nécessite la stack complète démarrée
# (infrastructure, API migrée et démarrée, front servi) — voir .github/workflows/ci.yml
cd front && npm run test:e2e
```

## Intégration continue et release

- `ci.yml` : à chaque push/PR vers `main`, lint, build/typecheck et
  tests de chaque composant, dans des jobs indépendants (un échec dans
  un composant ne fait échouer que son job).
- `release.yml` : sur un tag `v*` ou un déclenchement manuel, build des
  images Docker de l'API, du worker et du front, exportées en archives
  `.tar.gz` attachées à une release GitHub.

Détails dans `.github/workflows/README.md`.

## Observabilité

L'API et le worker exposent chacun un endpoint `/metrics` au format
Prometheus. `observability/prometheus/` fournit la configuration de
scrape et des règles d'alerte (taux d'erreurs 5xx, lag Kafka,
indisponibilité de service) ; `observability/grafana/` fournit un
dashboard prêt à importer. Détails dans les README de chaque dossier.

## Démarche d'ingénierie et revue

### Périmètre couvert

Les 24 tickets fonctionnels et d'infrastructure du projet sont
implémentés et mergés dans `main`, dans l'ordre : scaffolding du
monorepo, infrastructure locale (PostgreSQL, Kafka), API NestJS
complète (CRUD, historique de statut, publication Kafka, Swagger,
métriques, tests), worker Python (consommation idempotente, calcul de
statistiques, métriques, tests), front Vue 3 (CRUD complet, tests
E2E), infrastructure cible (Terraform pour le front, Kubernetes pour
l'API et le worker, Ansible pour la préparation d'hôte), observabilité
(Prometheus, Grafana) et CI/CD (intégration continue, release).

### Choix d'architecture

Les décisions structurantes et leurs alternatives écartées sont
tracées dans `docs/decisions.md` (ADR-001 à ADR-009), notamment :
publication Kafka non bloquante pour la réponse HTTP, idempotence du
worker par table de déduplication, formules des statistiques, mesure
du lag Kafka, choix de TypeORM, statuts dupliqués entre composants
plutôt qu'un package partagé, gestion du schéma du worker sans
migrations versionnées, choix d'hébergement (S3/CloudFront pour le
front, Kubernetes pour l'API et le worker), et format des artefacts de
release.

### Limites assumées

Documentées avec leur justification dans `docs/issues/README.md` :
perte possible d'un événement Kafka si le broker est indisponible au
moment précis de la publication, message Kafka invalide ignoré sans
file de messages en échec, absence d'authentification sur l'API (hors
périmètre fonctionnel de ce projet), statuts dupliqués entre
composants sans garde-fou automatique, routage Service/Ingress
Kubernetes non vérifié de bout en bout sur l'environnement de
développement utilisé, et création de release GitHub non vérifiée en
conditions réelles pendant le développement.

### Points vérifiés manuellement

Chaque ticket a été validé contre une infrastructure réelle plutôt que
par simple relecture du code, en particulier :

- Coupure du broker Kafka pendant une création de candidature : la
  requête HTTP répond toujours `201`, l'échec de publication est
  journalisé (ADR-001).
- Rejeu d'un même événement Kafka (redémarrage brutal du worker,
  double production d'un message) : aucune perte ni duplication de
  l'état dérivé (ADR-002).
- Déploiement réel sur un cluster `kind` local : les trois pods
  atteignent `1/1 Ready`, le fallback SPA du front répond `200` sur
  une route profonde (`infra/k8s/README.md`).
- Playbook Ansible exécuté sur un conteneur systemd privilégié
  (`geerlingguy/docker-ubuntu2204-ansible`) : exécution réelle,
  deuxième exécution idempotente (`changed=0`), services et pare-feu
  vérifiés après coup (`infra/ansible/README.md`).
- Règles d'alerte Prometheus vérifiées par `promtool test rules`, lag
  Kafka observé monter puis redescendre à 0 avec un vrai broker, import
  réussi du dashboard dans une instance Grafana jetable
  (`observability/*/README.md`).
- Workflow `ci.yml` exécuté avec `act` contre l'état réel du dépôt,
  avec une vraie stack (PostgreSQL, Kafka, API, front) plutôt qu'une
  simple relecture du YAML : trois bugs réels trouvés et corrigés
  (restriction `tsconfig.build.json` manquante, dépendances système
  Cypress absentes, migrations non appliquées avant le démarrage de
  l'API) ; critère d'isolation des jobs vérifié en cassant
  volontairement le lint de l'API et en confirmant que seul son job
  échoue.
- Workflow `release.yml` : build des trois images Docker et export en
  archives `.tar.gz` vérifiés réellement (rechargement des images
  depuis les archives confirmé) ; la publication effective de la
  release GitHub, elle, n'a pas été déclenchée pendant le
  développement (voir « Limites assumées » ci-dessus).
