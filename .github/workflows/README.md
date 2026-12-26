# .github/workflows

## ci.yml

Déclenché sur chaque push et pull request vers `main`. Trois jobs
indépendants, un par composant, qui s'exécutent en parallèle et
échouent indépendamment les uns des autres :

- **api** : installation, lint (ESLint), build (`nest build`, qui fait
  aussi office de vérification de typage), tests unitaires Jest.
  Aucune base de données requise (les tests unitaires mockent le
  repository).
- **worker** : installation, lint (ruff), tests pytest contre un vrai
  PostgreSQL démarré comme service du job (`services.postgres`).
- **front** : installation, lint (oxlint puis ESLint), vérification de
  types (`vue-tsc`), build Vite, puis tests end-to-end Cypress contre
  la stack complète : PostgreSQL et Kafka via `docker compose --profile
  dev`, l'API buildée et démarrée en tâche de fond après migration de
  la base, et le serveur de dev Vite.

### Pourquoi `migration:run` avant de démarrer l'API

Le conteneur PostgreSQL du `docker-compose` démarre avec un schéma
vide : sans exécuter les migrations TypeORM, toute requête touchant
une table (par exemple `POST /candidatures`) échoue avec `relation
"candidatures" does not exist`. C'est une dépendance réelle du
démarrage de l'API en production, pas une particularité de la CI.

### Lint sans correction automatique

Les scripts npm `lint` d'`api` et de `front` utilisent `--fix`, ce qui
masquerait une vraie erreur de lint en la corrigeant silencieusement
avant que la CI puisse la voir. Le workflow invoque donc les linters
directement (`npx eslint ...`, `npx oxlint .`) sans `--fix`.

### Validation réalisée

Les trois jobs ont été exécutés avec [`act`](https://github.com/nektos/act)
(image `catthehacker/ubuntu:act-latest`) contre l'état réel du dépôt,
en démarrant une vraie infrastructure (PostgreSQL, Kafka, l'API et le
front) plutôt qu'en se contentant de relire le YAML :

- `api` et `worker` passent au vert sur un premier run.
- `front` a nécessité trois corrections réelles, trouvées en
  reproduisant chaque échec en dehors de `act` : l'absence de
  restriction `include: ["src/**/*"]` dans `api/tsconfig.build.json`
  (qui cassait `node dist/main` hors Docker), l'absence des
  dépendances système Linux de Cypress (dont Xvfb), et l'absence de
  migration de la base avant le démarrage de l'API.
- Critère « un échec dans un composant ne fait échouer que son job » :
  vérifié en introduisant une erreur de lint volontaire dans
  `api/src/main.ts` (import inutilisé) et en relançant les trois jobs :
  seul `api` échoue, `worker` et `front` restent au vert. L'erreur a
  ensuite été retirée.

### Limite connue de `act`

`act` est utile pour valider le comportement réel du workflow, mais ce
n'est pas un clone exact d'un runner GitHub Actions : il partage le
réseau et la visibilité des processus de l'hôte, et peut laisser des
conteneurs ou processus en arrière-plan orphelins après un run
interrompu. Après un run qui échoue, il faut vérifier qu'aucun
conteneur `act-CI-*` ni pile `docker compose` ne reste actif avant de
relancer.
