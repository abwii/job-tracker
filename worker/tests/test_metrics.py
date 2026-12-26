from __future__ import annotations

import json
import urllib.request

from worker.metrics import (
    calculer_lag,
    demarrer_serveur_metrics,
    messages_consommes_total,
    mettre_a_jour_lag,
    mettre_a_jour_statistiques,
)
from worker.stats import Statistiques


def test_le_serveur_metrics_expose_les_compteurs_et_jauges_au_format_prometheus():
    server, _thread = demarrer_serveur_metrics(0)  # port 0 : port libre attribué par l'OS
    port = server.server_port

    try:
        messages_consommes_total.inc()
        mettre_a_jour_statistiques(
            Statistiques(
                total_candidatures=2,
                candidatures_avec_reponse=1,
                taux_reponse=0.5,
                delai_moyen_premiere_reponse_jours=3.0,
            )
        )

        with urllib.request.urlopen(f"http://localhost:{port}/metrics") as response:
            assert response.status == 200
            corps = response.read().decode("utf-8")

        assert "worker_messages_consommes_total" in corps
        assert "worker_messages_dupliques_total" in corps
        assert "worker_erreurs_deserialisation_total" in corps
        assert "worker_taux_reponse 0.5" in corps
        assert "worker_delai_moyen_premiere_reponse_jours 3.0" in corps
    finally:
        server.shutdown()
        server.server_close()


def test_les_statistiques_indisponibles_sont_exposees_en_nan():
    server, _thread = demarrer_serveur_metrics(0)
    port = server.server_port

    try:
        mettre_a_jour_statistiques(
            Statistiques(
                total_candidatures=0,
                candidatures_avec_reponse=0,
                taux_reponse=None,
                delai_moyen_premiere_reponse_jours=None,
            )
        )

        with urllib.request.urlopen(f"http://localhost:{port}/metrics") as response:
            corps = response.read().decode("utf-8")

        assert "worker_taux_reponse NaN" in corps
        assert "worker_delai_moyen_premiere_reponse_jours NaN" in corps
    finally:
        server.shutdown()
        server.server_close()


def test_le_lag_est_la_difference_entre_le_watermark_et_loffset_traite():
    assert calculer_lag(high_watermark=10, offset_traite=7) == 2


def test_le_lag_ne_descend_jamais_sous_zero():
    assert calculer_lag(high_watermark=5, offset_traite=9) == 0


def test_la_jauge_de_lag_est_exposee_par_partition():
    server, _thread = demarrer_serveur_metrics(0)
    port = server.server_port

    try:
        mettre_a_jour_lag(partition=0, high_watermark=12, offset_traite=9)

        with urllib.request.urlopen(f"http://localhost:{port}/metrics") as response:
            corps = response.read().decode("utf-8")

        assert 'worker_kafka_consumer_lag_messages{partition="0"} 2.0' in corps
    finally:
        server.shutdown()
        server.server_close()


def test_le_endpoint_status_expose_les_memes_valeurs_en_json():
    server, _thread = demarrer_serveur_metrics(0)
    port = server.server_port

    try:
        mettre_a_jour_statistiques(
            Statistiques(
                total_candidatures=2,
                candidatures_avec_reponse=1,
                taux_reponse=0.5,
                delai_moyen_premiere_reponse_jours=3.0,
            )
        )

        with urllib.request.urlopen(f"http://localhost:{port}/status") as response:
            assert response.status == 200
            assert response.headers["Content-Type"] == "application/json"
            assert response.headers["Access-Control-Allow-Origin"] == "*"
            etat = json.loads(response.read().decode("utf-8"))

        assert etat["worker_taux_reponse"] == 0.5
        assert etat["worker_delai_moyen_premiere_reponse_jours"] == 3.0
    finally:
        server.shutdown()
        server.server_close()
