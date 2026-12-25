# front

Application Vue 3 (Composition API) / TypeScript : vue liste avec
recherche et filtres, page de détail avec historique de statut,
formulaire de création/édition, suppression avec confirmation.

## Démarrage local

Prérequis : Node.js 22+.

```bash
npm install
cp .env.example .env   # ajuster VITE_API_BASE_URL si besoin
npm run dev
```

L'application démarre sur `http://localhost:5173` avec la navigation
entre les routes principales (pages placeholder, vues métier à venir
dans les tickets suivants) :

- `/` : liste des candidatures
- `/candidatures/nouvelle` : création
- `/candidatures/:id` : détail
- `/candidatures/:id/editer` : édition

## Client HTTP

`src/services/http.ts` configure une instance axios (base URL depuis
`VITE_API_BASE_URL`) avec normalisation des erreurs API vers une forme
commune `{ statusCode, message }`, alignée sur le format de réponse
d'erreur de l'API NestJS. `src/services/candidatures.ts` expose les
fonctions typées (lister, obtenir, créer, modifier, supprimer,
historique) consommées par les vues.

## Qualité

```bash
npm run lint     # ESLint + Oxlint
npm run build    # vérification TypeScript + build de production
```

## Tests E2E (Cypress)

Les parcours principaux (création, filtrage par statut, consultation du
détail, changement de statut, suppression avec confirmation) sont
couverts par des tests Cypress dans `cypress/e2e/candidatures.cy.ts`.
Chaque test crée ses propres données via l'API (jeux de données isolés,
noms uniques) et les nettoie en fin de test, sans dépendre de l'état de
la base de développement.

Prérequis : l'API et le front doivent tourner, avec Postgres/Kafka
lancés via `docker-compose` :

```bash
docker compose --profile dev up -d   # Postgres + Kafka
# dans api/ : npm run migration:run && npm run start:dev
# dans front/ : npm run dev
```

Puis, dans `front/` :

```bash
npm run test:e2e      # exécution headless (CI)
npm run cypress:open  # mode interactif
```

Variables d'environnement optionnelles : `CYPRESS_BASE_URL` (défaut
`http://localhost:5173`) et `CYPRESS_API_URL` (défaut
`http://localhost:3000`).
