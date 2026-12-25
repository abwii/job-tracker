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
