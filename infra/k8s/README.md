# infra/k8s

Manifests Kubernetes pour déployer l'API, le worker et le front dans
un cluster, testables localement avec [kind](https://kind.sigs.k8s.io/).

## Contenu

| Fichier                  | Contenu                                           |
| ------------------------ | -------------------------------------------------- |
| `00-namespace.yaml`       | Namespace `job-tracker`                            |
| `01-configmap.yaml`       | Configuration non sensible (hôtes, ports, Kafka…)  |
| `02-secret.example.yaml`  | **Template** de Secret — ne contient aucune vraie valeur |
| `03-api.yaml`             | Deployment + Service de l'API                      |
| `04-worker.yaml`          | Deployment + Service du worker                     |
| `05-front.yaml`           | Deployment + Service du front                      |
| `06-ingress.yaml`         | Ingress exposant le front et l'API                 |
| `kind-cluster.yaml`       | Config de cluster `kind` (contrôleur Ingress prêt) |

Les images (`api/Dockerfile`, `worker/Dockerfile`, `front/Dockerfile`
à la racine de chaque composant) sont construites localement pour les
tests `kind` ; leur publication en registre est traitée par le
pipeline de release (ticket CI/CD dédié), pas par ces manifests.

## Secret : jamais de valeur réelle committée

`02-secret.example.yaml` n'est qu'un gabarit. Pour l'utiliser :

```bash
cp infra/k8s/02-secret.example.yaml infra/k8s/secret.yaml
# éditer infra/k8s/secret.yaml avec les vraies valeurs
kubectl apply -f infra/k8s/secret.yaml
```

`infra/k8s/secret.yaml` est exclu par le `.gitignore` racine.

## Probes de liveness/readiness

- **API** : `GET /health` (`api/src/modules/health`), qui vérifie
  aussi la connexion à la base de données.
- **Worker** : le serveur de métriques Prometheus (`/metrics`,
  démarré avant la tentative de connexion Kafka) sert de signal de
  santé existant — le worker n'expose pas d'endpoint `/health` dédié.
- **Front** : `GET /` sur le serveur nginx statique.

## Tester avec un cluster `kind` local

```bash
# 1. Construire les images
docker build -t job-tracker-api:local api/
docker build -t job-tracker-worker:local worker/
docker build -t job-tracker-front:local front/ \
  --build-arg VITE_API_BASE_URL=http://api.job-tracker.local

# 2. Créer le cluster et y charger les images
kind create cluster --name job-tracker --config infra/k8s/kind-cluster.yaml
kind load docker-image job-tracker-api:local job-tracker-worker:local job-tracker-front:local \
  --name job-tracker

# 3. Installer le contrôleur Ingress nginx (recette officielle kind)
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
kubectl wait --namespace ingress-nginx --for=condition=ready pod \
  --selector=app.kubernetes.io/component=controller --timeout=120s

# 4. Déployer (nécessite un Postgres/Kafka joignables depuis le
#    cluster — non fournis par ces manifests, voir plus bas)
cp infra/k8s/02-secret.example.yaml infra/k8s/secret.yaml
# éditer infra/k8s/secret.yaml si besoin
kubectl apply -f infra/k8s/

# 5. Vérifier
kubectl get pods -n job-tracker
```

Avec le contrôleur Ingress et des entrées `/etc/hosts` pointant
`front.job-tracker.local` et `api.job-tracker.local` vers
`127.0.0.1`, le front et l'API sont joignables en HTTP standard.

### Base de données et Kafka

Ces manifests déploient uniquement l'API, le worker et le front —
pas PostgreSQL ni Kafka. `DB_HOST` (ConfigMap) et `KAFKA_BROKERS`
pointent par défaut vers des noms de Service (`postgres`, `kafka`)
que l'environnement cible doit fournir (soit des Deployments dédiés,
soit des services managés externes). Sans ces dépendances
joignables, l'API retente la connexion indéfiniment (TypeORM) et le
worker redémarre en boucle (comportement existant, hors périmètre de
ce ticket) — les probes reflètent fidèlement cet état.

## Validation réalisée

- `kubectl apply --dry-run=client -f infra/k8s/` : tous les manifests
  passent la validation de schéma sans erreur.
- Déploiement réel sur un cluster `kind` local : les trois pods
  (`api`, `worker`, `front`) atteignent l'état `1/1 Ready` une fois
  une base de données joignable fournie, confirmant que les probes
  sont correctement configurées.
- Une route SPA profonde (`/candidatures/123`) vérifiée directement
  contre le pod `front` déployé répond `200` (fallback `index.html`),
  pas une erreur brute.

Limite connue de cet environnement de développement : le routage via
`ClusterIP`/Ingress (donc l'accès par noms de Service ou par
l'Ingress) n'a pas pu être vérifié de bout en bout ici, `kube-proxy`
ne parvenant pas à poser ses règles iptables sur cet hôte (module
noyau `xt_comment` absent pour le noyau actuellement démarré). Le
réseau pod-à-pod (CNI) fonctionne normalement et a permis de valider
les Deployments, les probes et le fallback SPA.
