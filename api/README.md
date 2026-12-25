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

## Scripts utiles

- `npm run start:dev` : démarrage en mode watch
- `npm run lint` : ESLint
- `npm run format` : Prettier
- `npm test` / `npm run test:e2e` : tests Jest (voir le ticket dédié
  pour la suite complète)
