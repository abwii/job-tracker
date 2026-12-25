# Suivi de candidatures

Application de suivi de candidatures d'emploi : création et suivi des
candidatures, historique des changements de statut, et calcul de
statistiques (taux de réponse, délai moyen avant première réponse) à
partir d'un flux d'événements.

Le projet est organisé en monorepo, chaque composant étant autonome et
testable indépendamment.

## Sommaire

| Dossier | Contenu |
| --- | --- |
| `api/` | API NestJS/TypeScript : CRUD des candidatures, historique de statut, publication d'événements Kafka, documentation OpenAPI. |
| `front/` | Application Vue 3 / TypeScript : liste, détail, formulaire de création/édition, suppression. |
| `worker/` | Worker Python consommant les événements Kafka et calculant les statistiques de candidatures. |
| `infra/terraform/` | Modules Terraform pour l'hébergement statique du front (S3 + CloudFront). |
| `infra/k8s/` | Manifests Kubernetes pour le déploiement de l'API, du worker et du front. |
| `infra/ansible/` | Playbook de préparation d'un hôte Linux. |
| `observability/prometheus/` | Configuration de scrape et règles d'alerte Prometheus. |
| `observability/grafana/` | Dashboard Grafana de suivi applicatif. |
| `docs/decisions.md` | Journal des décisions d'architecture. |
| `docs/issues/` | Limites connues et points non couverts. |
| `docker-compose.yml` | Orchestration locale de l'infrastructure et des services applicatifs. |

L'avancement du projet est suivi via les tickets du dépôt, traités dans
l'ordre. Les instructions d'installation et de lancement complètes
seront ajoutées une fois les composants applicatifs en place.
