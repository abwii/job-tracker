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
