from __future__ import annotations

import urllib.request

from worker.metrics import (
    demarrer_serveur_metrics,
    messages_consommes_total,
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
