# Décisions d'architecture

Ce document trace les décisions techniques structurantes prises pendant
le développement du projet, au fur et à mesure de l'avancement des
tickets. Chaque décision suit le gabarit ci-dessous.

## Gabarit

## ADR-NNN : <titre de la décision>

**Date** : AAAA-MM-JJ
**Ticket** : #N

### Contexte

Quel problème fallait-il résoudre ? Quelles contraintes s'appliquaient ?

### Décision

Quel choix a été retenu ?

### Alternatives envisagées

Quelles autres options ont été considérées, et pourquoi n'ont-elles pas
été retenues ?

### Conséquences

Quels sont les impacts, positifs et négatifs, de ce choix sur la suite
du projet ?

---

## ADR-001 : publication Kafka non bloquante pour la réponse HTTP

**Date** : 2026-12-25
**Ticket** : #6

### Contexte

La création d'une candidature et chaque changement de statut doivent
déclencher la publication d'un événement `application.status.changed`
sur Kafka, consommé plus tard par le worker de statistiques. Le broker
Kafka est un composant d'infrastructure séparé qui peut être
indisponible (redémarrage, panne réseau) indépendamment de l'API et de
sa base de données.

### Décision

Les erreurs de publication (connexion ou envoi) sont interceptées et
journalisées dans `KafkaStatusChangedProducer`, sans jamais être
propagées à l'appelant. La création ou la mise à jour d'une
candidature réussit donc même si Kafka est indisponible au moment de
l'appel. Vérifié manuellement en coupant le broker Kafka pendant une
création : la requête `POST /candidatures` répond toujours `201` et
l'erreur de connexion est journalisée.

### Alternatives envisagées

- Bloquer la réponse HTTP tant que l'événement n'est pas confirmé
  publié (rejeté : couple la disponibilité de l'API de gestion des
  candidatures à celle de Kafka, pour un besoin — les statistiques —
  qui n'a pas besoin d'être temps réel).
- Mettre en place une outbox transactionnelle (table d'événements en
  attente, republiée par un processus séparé) pour garantir l'envoi
  même après un redémarrage de l'API (écarté pour ce projet : ajoute
  une complexité et une infrastructure supplémentaires non demandées
  par le périmètre fonctionnel).

### Conséquences

- Un événement peut être perdu si Kafka est indisponible au moment
  précis de la publication : c'est une limite assumée et documentée
  (voir `docs/issues/`), acceptable car les statistiques du worker
  sont une fonctionnalité annexe, pas le cœur métier du suivi de
  candidatures.
- L'historique des statuts en base (table `statuts_historique`, ticket
  #5) reste la source de vérité pour l'utilisateur final, même en cas
  de perte d'un événement Kafka.

## ADR-002 : idempotence du worker par table de déduplication

**Date** : 2026-12-25
**Ticket** : #11

### Contexte

Kafka garantit une livraison *at-least-once* : après un redémarrage du
worker survenu après le traitement d'un message mais avant le commit
de son offset, ce message (et éventuellement ceux qui le suivent) est
redistribué et retraité. Le worker consomme les événements par
partition dans l'ordre, avec un commit manuel après chaque traitement
réussi, donc les redistributions possibles sont des séquences
contiguës de messages déjà vus, pas un message isolé pris au hasard.

### Décision

Chaque événement est identifié par son `correlationId` (généré par
l'API à la publication). Avant d'appliquer un événement à l'état
dérivé du worker, celui-ci tente un
`INSERT ... ON CONFLICT (correlation_id) DO NOTHING` dans une table
`evenements_traites`. Si la ligne existait déjà (`rowcount == 0`),
l'événement est un doublon et n'est pas réappliqué. Sinon, l'état
dérivé (`candidature_etats`) est mis à jour dans la même transaction,
garantissant que le marqueur de déduplication et l'effet de
l'événement sont toujours cohérents entre eux.

Vérifié par test (`worker/tests/test_processing.py`) : un événement
rejoué deux fois ne modifie l'état dérivé qu'une fois, et un événement
périmé rejoué après qu'un événement plus récent a fait progresser le
statut ne fait pas régresser cet état. Vérifié aussi de bout en bout
avec un vrai broker Kafka (production du même message deux fois,
redémarrage du worker après un arrêt brutal) : aucune perte ni
duplication constatée.

### Alternatives envisagées

- Upsert « dernière écriture gagne » directement sur l'état dérivé,
  sans table de déduplication séparée (rejeté : plus fragile à
  raisonner et à tester dans le cas général, car la cohérence dépend
  alors de la forme exacte de chaque champ dérivé plutôt que d'une
  vérification unique et explicite par identifiant d'événement).

### Conséquences

- Chaque événement correctement traité laisse une ligne permanente
  dans `evenements_traites` : volume négligeable ici (un événement par
  création ou changement de statut de candidature), mais à surveiller
  si le volume d'événements devait croître significativement
  (purge éventuelle à envisager, non nécessaire pour ce projet).
- Un message qui échoue à la désérialisation ou à la validation
  pydantic (JSON invalide, schéma non respecté) est journalisé puis
  ignoré — son offset est tout de même commité. Choix assumé par
  simplicité plutôt qu'une file de messages en échec dédiée : un
  message invalide reste visible dans les logs structurés du worker,
  mais n'est jamais retraité automatiquement.

## ADR-003 : formule du taux de réponse et du délai moyen

**Date** : 2026-12-25
**Ticket** : #12

### Contexte

Le worker doit calculer deux statistiques à partir des événements
`application.status.changed` : un taux de réponse et un délai moyen
avant première réponse. Le statut `envoyee` représente l'état initial
d'une candidature (aucun retour de l'entreprise) ; tous les autres
statuts (`relance`, `entretien`, `refus`, `offre`) représentent une
situation où la candidature a progressé au-delà de ce point de départ.

### Décision

- **Taux de réponse** : proportion de candidatures dont le statut
  *actuel* n'est plus `envoyee`, sur l'ensemble des candidatures
  connues. Calculé sur l'état courant (`candidature_etats`), pas sur
  un comptage d'événements — une candidature qui est passée par
  plusieurs statuts ne compte qu'une fois.
- **Délai moyen avant première réponse** : moyenne, en jours, du délai
  entre la date de création d'une candidature et sa première
  transition hors de `envoyee`, pour les seules candidatures ayant
  connu une telle transition. Une candidature créée directement avec
  un statut autre que `envoyee` compte dans le taux de réponse, mais
  n'a pas de délai calculable (pas de transition observée).
- Les deux statistiques valent `None` (pas 0) quand elles ne sont pas
  calculables (aucune candidature pour le taux, aucune réponse reçue
  pour le délai), afin de ne pas laisser croire à un taux ou un délai
  réellement nul.

Vérifié par test (`worker/tests/test_stats.py`) sur des cas nominaux
(plusieurs candidatures, délais différents) et limites (aucune
candidature, aucune réponse, candidature créée directement avec un
statut de réponse).

### Alternatives envisagées

- Compter les transitions plutôt que l'état courant pour le taux de
  réponse (écarté : une candidature avec plusieurs changements de
  statut serait comptée plusieurs fois, biaisant le taux à la hausse).

### Conséquences

- Le taux de réponse et le délai moyen sont recalculés par simple
  lecture de `candidature_etats` : aucun recalcul ne nécessite de
  rejouer l'historique complet des événements.

---

## ADR-004 : mesure du lag Kafka par watermark interrogé à chaque message

**Date** : 2026-12-26
**Ticket** : #22

### Contexte

Le dashboard et les règles d'alerte Prometheus (ticket #22) doivent
pouvoir détecter un lag Kafka anormal côté worker. Jusqu'ici, le
worker n'exposait qu'un compteur de messages consommés
(`worker_messages_consommes_total`), insuffisant pour distinguer un
simple ralentissement du trafic d'un retard de consommation réel.

### Décision

Ajouter une jauge `worker_kafka_consumer_lag_messages` (par
partition), mise à jour après chaque message traité et commité :
lag = high watermark de la partition − (offset traité + 1), jamais
négatif. Le watermark est interrogé via
`Consumer.get_watermark_offsets(..., cached=False)` à chaque
message plutôt qu'à intervalle régulier.

### Alternatives envisagées

- Rafraîchir le watermark toutes les N secondes via un minuteur
  séparé plutôt qu'à chaque message : écarté pour l'instant, par
  simplicité (pas de minuteur ni d'état supplémentaire à gérer) — le
  débit attendu de cette application rend l'aller-retour broker
  supplémentaire par message négligeable. À revoir si le débit réel
  constaté en production rend ce coût significatif.
- Utiliser un exporter Kafka dédié (type `kafka-exporter`) lisant les
  offsets committés sur le broker : écarté pour ce ticket, car cela
  ajoute un composant d'infrastructure supplémentaire hors du
  périmètre défini (dashboard et règles à partir des métriques déjà
  exposées par l'API et le worker).

### Conséquences

- Le lag est désormais mesurable par partition et exploitable pour
  une alerte Prometheus dédiée.
- Chaque message traité coûte un appel réseau supplémentaire au
  broker ; acceptable au volume actuel, à surveiller si le débit
  augmente significativement.

## ADR-005 : TypeORM comme ORM de l'API

**Date** : 2026-12-25
**Ticket** : #3

### Contexte

L'API NestJS a besoin d'un ORM pour PostgreSQL, avec une gestion de
schéma reproductible (migrations versionnées plutôt qu'une
synchronisation automatique du schéma à partir des entités, inadaptée
dès qu'une base contient des données réelles).

### Décision

TypeORM, via `@nestjs/typeorm`. Les entités (`Candidature`,
`StatutHistorique`) sont annotées par décorateurs, et chaque évolution
de schéma est une migration versionnée dans
`api/src/database/migrations/`, générée par
`npm run migration:generate` puis relue avant d'être committée.
`synchronize` reste désactivé en toute circonstance (y compris en
développement), pour que le comportement de la base en local soit
identique à celui d'un environnement où les migrations sont la seule
voie d'évolution du schéma.

### Alternatives envisagées

- Prisma : écarté pour rester sur l'intégration NestJS la plus
  directement documentée et la plus largement utilisée avec ce
  framework (`@nestjs/typeorm`), plutôt que d'ajouter une couche de
  génération de client séparée.
- `synchronize: true` en développement, migrations seulement en
  production : écarté pour éviter un écart de comportement entre les
  environnements, source classique de migrations oubliées ou
  incorrectes découvertes tardivement (illustré par le bug réel
  rencontré au ticket #23, voir plus bas).

### Conséquences

- Toute évolution du schéma doit passer par une migration explicite,
  relue avant d'être committée.
- Un oubli d'exécuter les migrations avant de démarrer l'API se
  traduit par une erreur `relation "..." does not exist` au premier
  accès à la table concernée. Ce n'est pas théorique : c'est
  exactement ce qui a été découvert et corrigé au ticket #23, où le
  workflow `ci.yml` démarrait l'API contre un PostgreSQL neuf sans
  avoir exécuté `npm run migration:run` au préalable.

## ADR-006 : statuts dupliqués manuellement entre l'API, le front et le worker

**Date** : 2026-12-25
**Ticket** : #14

### Contexte

Les cinq statuts de candidature (`envoyee`, `relance`, `entretien`,
`refus`, `offre`) doivent être identiques et strictement typés dans
les trois composants : l'énumération TypeScript de l'API
(`StatutCandidature`), celle du front (`front/src/types/candidature.ts`,
avec ses libellés d'affichage dans `front/src/constants/statuts.ts`),
et leur usage comme chaînes de caractères côté worker Python
(`events.py`, `stats.py`, `processing.py`).

### Décision

Chaque composant déclare sa propre représentation des statuts,
sans package partagé. La cohérence entre les trois est assurée par les
tests de chaque composant (dont les tests E2E Cypress, qui passent par
l'API réelle) plutôt que par un contrat de type partagé au niveau du
monorepo.

### Alternatives envisagées

- Package TypeScript partagé (`packages/shared-types`) consommé par
  l'API et le front : écarté pour ce projet, car cela ajoute une étape
  de build et de publication (ou de lien local) supplémentaire pour un
  gain limité à cinq valeurs constantes, qui changent rarement. Le
  worker, en Python, n'aurait de toute façon pas pu consommer ce
  package TypeScript directement.
- Schéma JSON ou fichier de configuration unique généré vers chaque
  langage : écarté, complexité disproportionnée par rapport au
  périmètre du projet.

### Conséquences

- Un ajout ou un renommage de statut doit être répercuté manuellement
  dans les trois composants ; aucun mécanisme ne le signale
  automatiquement si l'un des trois est oublié, hors échec probable
  d'un test d'intégration ou E2E touchant le statut concerné. Limite
  assumée, documentée dans `docs/issues/`.

## ADR-007 : schéma du worker géré par un `CREATE TABLE IF NOT EXISTS` idempotent, sans migrations versionnées

**Date** : 2026-12-25
**Ticket** : #11

### Contexte

Le worker a besoin de deux tables internes, propres à son état dérivé
(`evenements_traites` pour la déduplication, `candidature_etats` pour
l'état courant utilisé par les statistiques) — distinctes des tables
métier (`candidatures`, `statuts_historique`) gérées par les
migrations TypeORM de l'API.

### Décision

Le worker exécute, à chaque démarrage, un script SQL idempotent
(`CREATE TABLE IF NOT EXISTS ...`, `ALTER TABLE ... ADD COLUMN IF NOT
EXISTS ...`) dans `worker/src/worker/db.py`, plutôt que d'adopter un
outil de migrations versionnées (Alembic ou équivalent).

### Alternatives envisagées

- Alembic : écarté, car le worker ne possède aucune donnée métier —
  seulement un état dérivé, entièrement reconstructible en rejouant les
  événements Kafka depuis le début si nécessaire. L'outillage complet
  d'un système de migrations versionnées n'apporte pas de valeur pour
  ce volume de schéma (deux tables, quelques colonnes).
- Laisser l'API gérer ces tables via ses propres migrations TypeORM :
  écarté pour garder le worker autonome et déployable indépendamment
  de l'API, sans dépendance d'ordre de démarrage entre les deux.

### Conséquences

- Le worker peut démarrer seul contre une base vide et créer son
  schéma sans étape manuelle préalable, contrairement à l'API (voir
  ADR-005).
- Toute évolution de schéma plus complexe qu'un ajout de colonne
  (renommage, changement de type, migration de données) devrait être
  écrite à la main dans ce script, sans garde-fou outillé — limite
  acceptée au vu de la simplicité actuelle du schéma.

## ADR-008 : hébergement du front sur S3 + CloudFront, de l'API et du worker sur Kubernetes

**Date** : 2026-12-26
**Ticket** : #19, #20

### Contexte

Le front est une application statique (SPA Vue, servie après build par
de simples fichiers). L'API et le worker sont des processus
applicatifs avec état (connexions base de données et Kafka) et
nécessitent un environnement d'exécution continu.

### Décision

- **Front** : bucket S3 privé servi uniquement via une distribution
  CloudFront (Origin Access Control, pas d'accès S3 public), avec
  réécriture des erreurs `403`/`404` vers `/index.html` pour le
  fallback SPA. Voir `infra/terraform/README.md`.
- **API et worker** : conteneurisés (Dockerfiles dédiés) et déployés
  via des manifests Kubernetes (`infra/k8s/`), testés localement avec
  un cluster `kind`.

### Alternatives envisagées

- Héberger aussi le front dans le cluster Kubernetes (via le
  Dockerfile `front/Dockerfile` existant, qui sert les fichiers buildés
  par nginx) : possible et effectivement testé en local avec `kind`
  (ticket #20), mais le choix de référence pour un environnement cible
  réel reste S3 + CloudFront, moins coûteux et plus simple à opérer
  pour un contenu purement statique qui n'a besoin d'aucun calcul
  serveur.
- Fonctions serverless (type AWS Lambda) pour l'API : écarté,
  l'API maintient une connexion Kafka persistante (producteur) peu
  adaptée à un modèle d'exécution à la demande.

### Conséquences

- Deux mécanismes de déploiement distincts à maintenir (Terraform pour
  le front, manifests Kubernetes pour l'API et le worker), plutôt
  qu'un seul pipeline homogène.
- Le routage interne au cluster (Service/Ingress) n'a pu être vérifié
  de bout en bout que partiellement dans cet environnement de
  développement (limite d'hôte, voir `infra/k8s/README.md` et
  `docs/issues/`) ; le réseau pod-à-pod et les probes, eux, ont été
  validés avec un vrai cluster `kind`.

## ADR-009 : artefacts de release en archives `.tar.gz`, pas de registre de conteneurs

**Date** : 2026-12-26
**Ticket** : #24

### Contexte

Le workflow `release.yml` doit produire, pour un tag ou un
déclenchement manuel, des artefacts correspondant aux images Docker de
l'API, du worker et du front, attachés à une release GitHub
consultable.

### Décision

Chaque image est construite puis exportée avec `docker save | gzip`
en une archive `.tar.gz` par composant, attachée directement à la
release GitHub (`softprops/action-gh-release`) — sans publication vers
un registre de conteneurs (Docker Hub, GHCR, ECR...).

### Alternatives envisagées

- Publier les images vers GHCR (GitHub Container Registry), avec la
  release GitHub ne contenant que des notes renvoyant vers ces images :
  écarté pour ce ticket, car cela demande une authentification à un
  registre et élargit le périmètre défini (« build des artefacts »,
  pas « publication vers un registre ») ; à envisager dans un futur
  ticket de release si un déploiement continu vers un registre devient
  nécessaire.

### Conséquences

- Les artefacts sont consultables et téléchargeables directement
  depuis la page de release GitHub, sans compte de registre ni
  identifiants supplémentaires pour les récupérer.
- Récupérer une image nécessite de télécharger l'archive puis
  `docker load`, un geste supplémentaire par rapport à un simple
  `docker pull` depuis un registre.
- La création réelle d'une release par ce workflow n'a pas été
  vérifiée de bout en bout au moment de son implémentation (ticket
  #24) — seules les étapes de build et d'export ont été testées
  réellement, pour éviter de publier une release de test sur le dépôt
  réel. Voir `docs/issues/`.

## ADR-010 : PWA limitée au périmètre « installable », sans lecture hors ligne des données

**Date** : 2026-12-26
**Ticket** : #62

### Contexte

Le ticket #62 demandait d'évaluer une transformation en PWA plutôt que
de s'y engager à l'aveugle : manifeste, service worker, icônes
d'installation d'un côté ; lecture hors ligne des candidatures déjà
chargées de l'autre, nettement plus coûteuse (stratégie de cache des
données d'API, gestion du retour en ligne, désynchronisation
potentielle).

### Décision

Périmètre retenu : **installable uniquement**. `vite-plugin-pwa`
(Workbox) génère un manifeste web et un service worker qui met en
cache l'app shell (JS, CSS, HTML, icônes) avec une stratégie de
précache, mais ne met jamais en cache les réponses de l'API : hors
ligne, l'application se charge et s'affiche, mais toute action qui
dépend de l'API (liste des candidatures, création, modification)
échoue normalement, comme avant cette évolution.

### Alternatives envisagées

- Mettre aussi en cache les réponses de `GET /candidatures` (via une
  stratégie Workbox `StaleWhileRevalidate` ou `NetworkFirst`) pour
  permettre une consultation hors ligne des candidatures déjà
  chargées : écarté pour ce ticket. Cela demande de décider quoi
  faire des actions de mutation (création, modification, suppression)
  tentées hors ligne — les mettre en file d'attente pour une
  synchronisation au retour en ligne, ou les bloquer avec un message
  explicite — ce qui dépasse largement la valeur d'un outil à usage
  personnel et introduit un risque de données affichées périmées sans
  que l'utilisateur en soit informé.

### Conséquences

- L'application est installable (manifeste + service worker générés
  et servis, vérifiés via `vite preview` : `manifest.webmanifest`,
  `sw.js` et les icônes `192x192`/`512x512` répondent tous `200`).
- Un chargement entièrement hors ligne n'affiche aucune candidature :
  seule la coquille de l'application (navigation, formulaires vides)
  est disponible sans réseau.
- L'installabilité elle-même (bannière d'installation du navigateur)
  n'a pas pu être vérifiée visuellement dans l'environnement où ce
  ticket a été implémenté, faute d'accès à un navigateur ; seule la
  présence et la validité technique du manifeste et du service worker
  ont été vérifiées.
