from __future__ import annotations

import json
import math
import threading
from wsgiref.simple_server import WSGIServer, make_server

from prometheus_client import CollectorRegistry, Counter, Gauge, make_wsgi_app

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

lag_kafka_messages = Gauge(
    "worker_kafka_consumer_lag_messages",
    "Nombre de messages non encore consommés sur une partition "
    "(high watermark - dernier offset traité).",
    ["partition"],
    registry=registry,
)

# Initialisées à NaN : avant le premier calcul réel, 0 laisserait croire à un
# taux de réponse ou un délai réellement nul plutôt qu'à une absence de donnée.
taux_reponse.set(math.nan)
delai_moyen_premiere_reponse_jours.set(math.nan)


def construire_etat_json() -> dict[str, float | None]:
    """Valeurs courantes des métriques, sous une forme JSON simple pour le front."""
    etat: dict[str, float | None] = {}
    for famille in registry.collect():
        for echantillon in famille.samples:
            if echantillon.labels:
                suffixe = ",".join(f"{cle}={valeur}" for cle, valeur in echantillon.labels.items())
                cle = f"{echantillon.name}{{{suffixe}}}"
            else:
                cle = echantillon.name
            etat[cle] = None if math.isnan(echantillon.value) else echantillon.value
    return etat


def _app_wsgi(environ: dict[str, object], start_response) -> list[bytes]:  # noqa: ANN001
    """Sert /metrics (Prometheus) et /status (JSON), avec CORS ouvert.

    Les deux endpoints n'exposent que des données opérationnelles non
    sensibles : un CORS ouvert évite d'avoir à configurer une origine
    pour ce seul serveur, séparé de celui de l'API.
    """
    entetes_cors = [("Access-Control-Allow-Origin", "*")]

    if environ.get("PATH_INFO") == "/status":
        corps = json.dumps(construire_etat_json()).encode("utf-8")
        entetes = [
            *entetes_cors,
            ("Content-Type", "application/json"),
            ("Content-Length", str(len(corps))),
        ]
        start_response("200 OK", entetes)
        return [corps]

    return make_wsgi_app(registry)(environ, start_response)


def demarrer_serveur_metrics(port: int) -> tuple[WSGIServer, threading.Thread]:
    serveur = make_server("", port, _app_wsgi)
    thread = threading.Thread(target=serveur.serve_forever, daemon=True)
    thread.start()
    return serveur, thread


def mettre_a_jour_statistiques(stats: Statistiques) -> None:
    taux_reponse.set(stats.taux_reponse if stats.taux_reponse is not None else math.nan)
    delai_moyen_premiere_reponse_jours.set(
        stats.delai_moyen_premiere_reponse_jours
        if stats.delai_moyen_premiere_reponse_jours is not None
        else math.nan
    )


def calculer_lag(high_watermark: int, offset_traite: int) -> int:
    """Nombre de messages restant à consommer après avoir traité `offset_traite`.

    Jamais négatif : un watermark momentanément obsolète (lu juste avant la
    publication d'un nouveau message) ne doit pas afficher un lag négatif.
    """
    return max(high_watermark - (offset_traite + 1), 0)


def mettre_a_jour_lag(partition: int, high_watermark: int, offset_traite: int) -> None:
    lag_kafka_messages.labels(partition=str(partition)).set(
        calculer_lag(high_watermark, offset_traite)
    )
