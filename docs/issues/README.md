# docs/issues

Limites connues et points non couverts par l'implémentation, avec leur
justification. À compléter au fil des tickets et finalisé avec la
documentation de clôture du projet.

## Perte possible d'un événement Kafka (ticket #6)

La publication de `application.status.changed` n'est pas garantie : si
le broker Kafka est indisponible au moment de la création d'une
candidature ou d'un changement de statut, l'événement est perdu (après
journalisation de l'erreur) plutôt que mis en attente ou rejoué. Voir
ADR-001 dans `docs/decisions.md` pour le raisonnement complet. Impact :
les statistiques calculées par le worker (ticket #12) peuvent être
légèrement sous-estimées si cet incident survient ; la donnée de
référence (candidature et son historique de statut en base) n'est
jamais affectée.

## Message Kafka invalide ignoré sans file de messages en échec (ticket #11)

Si un message reçu sur `application.status.changed` n'est pas du JSON
valide ou ne respecte pas le schéma attendu (`StatusChangedEvent`), le
worker le journalise en erreur puis l'ignore (son offset est tout de
même commité) plutôt que de le router vers une file de messages en
échec dédiée. Voir ADR-002 dans `docs/decisions.md`. Impact : un tel
message n'est jamais retraité automatiquement ; sa seule trace est le
log structuré du worker au moment de la réception.

## Aucune authentification ni autorisation sur l'API (hors périmètre)

L'API (`GET`/`POST`/`PATCH`/`DELETE /candidatures`) ne vérifie
l'identité d'aucun appelant : il n'y a ni utilisateur, ni session, ni
jeton. Ce n'est pas un oubli mais un choix de périmètre : le besoin
fonctionnel exprimé pour ce projet est un suivi personnel de
candidatures, sans notion de compte ni de partage entre utilisateurs.
Impact : l'API ne doit pas être exposée publiquement sans un mécanisme
d'authentification ajouté en amont (passerelle, proxy authentifiant,
ou module NestJS dédié) ; c'est le cas pour les environnements de test
documentés (`kind`, `docker-compose`), jamais prévus pour une exposition
publique.

## Statuts de candidature dupliqués entre l'API, le front et le worker (ticket #14)

Les cinq statuts (`envoyee`, `relance`, `entretien`, `refus`, `offre`)
sont déclarés séparément dans l'API (TypeScript), le front
(TypeScript) et le worker (Python), sans contrat de type partagé. Voir
ADR-006 dans `docs/decisions.md` pour le raisonnement. Impact : un
ajout, un renommage ou une suppression de statut doit être répercuté
manuellement dans les trois composants ; rien ne signale
automatiquement un oubli, en dehors de l'échec probable d'un test
d'intégration ou E2E qui exercerait le statut concerné.

## Routage Service/Ingress Kubernetes non vérifié de bout en bout (ticket #20)

Sur l'environnement de développement utilisé pour tester les manifests
(`infra/k8s/`) avec un cluster `kind`, `kube-proxy` ne parvient pas à
poser ses règles `iptables` (module noyau `xt_comment` absent pour le
noyau actuellement démarré sur cet hôte — nécessiterait un redémarrage
de la machine, hors de portée ici). Le réseau pod-à-pod (CNI), les
Deployments, les probes de santé et le fallback SPA du front ont été
vérifiés avec un vrai cluster `kind` ; l'accès par nom de Service ou
par l'Ingress, lui, n'a pas pu l'être sur cet hôte précis. Voir
`infra/k8s/README.md` pour le détail. Sur un hôte standard (CI,
machine de développement sans cette contrainte noyau, cluster managé),
cette limitation ne s'applique pas.

## Création de release GitHub non vérifiée en conditions réelles (ticket #24)

Le workflow `release.yml` (build des images, export en archives
`.tar.gz`, publication d'une release GitHub) n'a été testé réellement
que jusqu'à l'étape d'export des archives : la dernière étape (création
effective de la release sur GitHub) n'a pas été déclenchée pendant le
développement, pour éviter de publier une release de test sur le
dépôt réel. Voir ADR-009 dans `docs/decisions.md`. Une vérification de
bout en bout (poussée d'un tag réel, ou déclenchement manuel depuis
l'onglet Actions) reste à faire, prévue pour un futur ticket de
release.

## Installabilité de la PWA non vérifiée visuellement (ticket #62)

Le manifeste web et le service worker générés par `vite-plugin-pwa`
ont été vérifiés techniquement (`manifest.webmanifest`, `sw.js` et les
icônes `192x192`/`512x512` répondent `200` via `vite preview`), mais la
bannière d'installation effective du navigateur n'a pas pu être
vérifiée, faute d'accès à un navigateur dans l'environnement où ce
ticket a été implémenté. Voir ADR-010 dans `docs/decisions.md`. Une
vérification manuelle (Chrome/Edge desktop ou mobile, menu
« Installer l'application ») reste à faire avant de considérer ce
ticket pleinement clos.
