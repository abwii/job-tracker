from __future__ import annotations

import math
from wsgiref.simple_server import WSGIServer

from prometheus_client import CollectorRegistry, Counter, Gauge, start_http_server

from worker.stats import Statistiques

registry = CollectorRegistry()

messages_consommes_total = Counter(
    "worker_messages_consommes_total",
    "Nombre de messages Kafka appliqués avec succès à l'état dérivé.",
    registry=registry,
)

messages_dupliques_total = Counter(
    "worker_messages_dupliques_total",
    "Nombre de messages Kafka ignorés car déjà traités (idempotence).",
    registry=registry,
)

erreurs_deserialisation_total = Counter(
    "worker_erreurs_deserialisation_total",
    "Nombre de messages Kafka invalides (JSON ou schéma) ignorés.",
    registry=registry,
)

taux_reponse = Gauge(
    "worker_taux_reponse",
    "Taux de réponse courant des candidatures (0 à 1). NaN si aucune candidature.",
    registry=registry,
)

delai_moyen_premiere_reponse_jours = Gauge(
    "worker_delai_moyen_premiere_reponse_jours",
    "Délai moyen avant première réponse, en jours. NaN si aucune réponse reçue.",
    registry=registry,
)

# Initialisées à NaN : avant le premier calcul réel, 0 laisserait croire à un
# taux de réponse ou un délai réellement nul plutôt qu'à une absence de donnée.
taux_reponse.set(math.nan)
delai_moyen_premiere_reponse_jours.set(math.nan)


def demarrer_serveur_metrics(port: int) -> tuple[WSGIServer, object]:
    return start_http_server(port, registry=registry)


def mettre_a_jour_statistiques(stats: Statistiques) -> None:
    taux_reponse.set(stats.taux_reponse if stats.taux_reponse is not None else math.nan)
    delai_moyen_premiere_reponse_jours.set(
        stats.delai_moyen_premiere_reponse_jours
        if stats.delai_moyen_premiere_reponse_jours is not None
        else math.nan
    )
