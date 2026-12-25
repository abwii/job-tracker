from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from worker.events import StatusChangedEvent, StatutCandidature
from worker.processing import traiter_evenement

CANDIDATURE_ID = "11111111-1111-1111-1111-111111111111"


def _event(**overrides: Any) -> StatusChangedEvent:
    defaults: dict[str, Any] = {
        "correlation_id": "corr-1",
        "candidature_id": CANDIDATURE_ID,
        "ancien_statut": None,
        "nouveau_statut": StatutCandidature.ENVOYEE,
        "horodatage": datetime(2026, 1, 1, tzinfo=UTC),
    }
    defaults.update(overrides)
    return StatusChangedEvent.model_validate(defaults)


def test_traiter_evenement_nouveau_est_applique(connection):
    event = _event()

    assert traiter_evenement(connection, event) is True

    with connection.cursor() as cursor:
        cursor.execute("SELECT count(*) FROM evenements_traites")
        assert cursor.fetchone()[0] == 1

        cursor.execute(
            "SELECT statut_actuel FROM candidature_etats WHERE candidature_id = %s",
            (event.candidature_id,),
        )
        assert cursor.fetchone()[0] == "envoyee"


def test_rejouer_le_meme_evenement_ne_le_traite_pas_deux_fois(connection):
    event = _event()

    premier_traitement = traiter_evenement(connection, event)
    second_traitement = traiter_evenement(connection, event)

    assert premier_traitement is True
    assert second_traitement is False

    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT count(*) FROM evenements_traites WHERE correlation_id = %s",
            (event.correlation_id,),
        )
        assert cursor.fetchone()[0] == 1


def test_rejouer_un_evenement_perime_ne_revient_pas_en_arriere(connection):
    """Simule une redistribution Kafka après redémarrage : l'événement le plus
    ancien est reçu une seconde fois après qu'un événement plus récent a déjà
    fait progresser le statut de la candidature. L'état dérivé ne doit pas
    revenir en arrière."""

    premier = _event()
    second = _event(
        correlation_id="corr-2",
        ancien_statut=StatutCandidature.ENVOYEE,
        nouveau_statut=StatutCandidature.ENTRETIEN,
        horodatage=datetime(2026, 1, 2, tzinfo=UTC),
    )

    traiter_evenement(connection, premier)
    traiter_evenement(connection, second)
    traiter_evenement(connection, premier)  # rejeu

    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT statut_actuel FROM candidature_etats WHERE candidature_id = %s",
            (premier.candidature_id,),
        )
        assert cursor.fetchone()[0] == "entretien"
