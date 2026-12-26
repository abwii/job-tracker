# api

API NestJS/TypeScript exposant les candidatures et leurs statuts :
CRUD, historique des changements de statut, publication d'événements
Kafka (`application.status.changed`) et documentation OpenAPI.

## Démarrage local

Prérequis : Node.js 22+, une instance PostgreSQL accessible (voir le
`docker-compose.yml` à la racine, profil `dev`).

```bash
cp .env.example .env   # ajuster les valeurs si besoin
npm install
npm run migration:run  # applique les migrations sur la base configurée
npm run start:dev
```

L'API démarre sur le port `APP_PORT` (3000 par défaut) et expose un
endpoint de santé sur `GET /health`, qui vérifie la connexion à la
base de données.

## Documentation OpenAPI

La documentation interactive est servie sur `GET /api/docs` (et son
JSON brut sur `GET /api/docs-json`) une fois l'API démarrée.

Le schéma est aussi exporté en fichier statique versionné
(`api/openapi.json`), à régénérer après toute modification des
contrôleurs ou DTO :

```bash
npm run docs:generate
```

Ce script démarre l'application Nest complète (mêmes prérequis que
`npm run start:dev` : PostgreSQL et Kafka accessibles) pour inspecter
ses routes, puis l'arrête.

## Migrations

Les migrations TypeORM sont reproductibles et versionnées dans
`src/database/migrations/`.

```bash
npm run migration:generate -- src/database/migrations/NomDeLaMigration
npm run migration:run
npm run migration:revert
```

## Tests

- `npm test` : tests unitaires (services, règles de validation des DTO,
  producteur Kafka avec `kafkajs` mocké — aucune base de données ni
  broker réel requis).
- `npm run test:cov` : tests unitaires avec rapport de couverture (seuil
  minimal configuré dans `package.json`).
- `npm run test:e2e` : tests d'intégration des principaux endpoints
  (CRUD, historique, pagination/filtrage, erreurs de validation).
  Nécessite PostgreSQL démarré (`docker-compose.yml`, profil `dev`) et
  une **base de données dédiée aux tests**, distincte de celle du
  développement (les tests vident les tables à chaque exécution) :

  ```bash
  # une fois, pour créer et migrer la base de test
  docker compose exec postgres psql -U job_tracker -d job_tracker \
    -c "CREATE DATABASE job_tracker_test;"
  cp .env.test.example .env.test
  cp .env.example .env               # fournit les identifiants PostgreSQL
  DB_DATABASE=job_tracker_test npm run migration:run

  npm run test:e2e
  ```

  Le producteur Kafka est remplacé par un mock dans les tests
  d'intégration : aucun broker Kafka réel n'est nécessaire pour les
  exécuter.

## Jeu de données de test

Pour explorer le front avec des données variées (statuts, tags, dates
étalées sur plusieurs semaines) plutôt qu'une base vide :

```bash
npm run seed   # API démarrée requise (voir « Démarrage local »)
```

Le script crée une vingtaine de candidatures via les vrais endpoints
REST (`POST`/`PATCH`), donc avec un historique de statut cohérent. Si
Kafka et le worker tournent aussi, les statistiques qu'expose le
worker (taux de réponse, délai moyen) reflètent également ce jeu de
données — sinon, seules les données côté API sont peuplées, ce qui
reste suffisant pour tester la liste, les filtres, les tags, le tri,
le Kanban, l'export et le graphique d'évolution. Le script est
additif : le relancer crée un nouveau lot plutôt que de remplacer le
précédent. Cibler une autre URL : `API_BASE_URL=http://localhost:4000 npm run seed`.

## Scripts utiles

- `npm run start:dev` : démarrage en mode watch
- `npm run lint` : ESLint
- `npm run format` : Prettier
- `npm run seed` : jeu de données de test (voir ci-dessus)
