from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from worker.events import StatusChangedEvent, StatutCandidature
from worker.processing import traiter_evenement
from worker.stats import calculer_statistiques

CORRELATION_COUNTER = iter(range(1, 1000))


def _event(candidature_id: str, **overrides: Any) -> StatusChangedEvent:
    defaults: dict[str, Any] = {
        "correlation_id": f"corr-{next(CORRELATION_COUNTER)}",
        "candidature_id": candidature_id,
        "ancien_statut": None,
        "nouveau_statut": StatutCandidature.ENVOYEE,
        "horodatage": datetime(2026, 1, 1, tzinfo=UTC),
    }
    defaults.update(overrides)
    return StatusChangedEvent.model_validate(defaults)


def test_aucune_candidature_renvoie_des_statistiques_vides(connection):
    stats = calculer_statistiques(connection)

    assert stats.total_candidatures == 0
    assert stats.candidatures_avec_reponse == 0
    assert stats.taux_reponse is None
    assert stats.delai_moyen_premiere_reponse_jours is None


def test_candidatures_sans_aucune_reponse(connection):
    traiter_evenement(connection, _event("11111111-1111-1111-1111-111111111111"))
    traiter_evenement(connection, _event("22222222-2222-2222-2222-222222222222"))

    stats = calculer_statistiques(connection)

    assert stats.total_candidatures == 2
    assert stats.candidatures_avec_reponse == 0
    assert stats.taux_reponse == 0.0
    assert stats.delai_moyen_premiere_reponse_jours is None


def test_taux_de_reponse_et_delai_moyen_sur_un_cas_mixte(connection):
    candidature_a = "11111111-1111-1111-1111-111111111111"
    candidature_b = "22222222-2222-2222-2222-222222222222"
    candidature_c = "33333333-3333-3333-3333-333333333333"

    # A : créée puis une réponse après 2 jours.
    traiter_evenement(
        connection,
        _event(candidature_a, horodatage=datetime(2026, 1, 1, tzinfo=UTC)),
    )
    traiter_evenement(
        connection,
        _event(
            candidature_a,
            ancien_statut=StatutCandidature.ENVOYEE,
            nouveau_statut=StatutCandidature.ENTRETIEN,
            horodatage=datetime(2026, 1, 3, tzinfo=UTC),
        ),
    )

    # B : créée puis une réponse après 4 jours.
    traiter_evenement(
        connection,
        _event(candidature_b, horodatage=datetime(2026, 1, 1, tzinfo=UTC)),
    )
    traiter_evenement(
        connection,
        _event(
            candidature_b,
            ancien_statut=StatutCandidature.ENVOYEE,
            nouveau_statut=StatutCandidature.REFUS,
            horodatage=datetime(2026, 1, 5, tzinfo=UTC),
        ),
    )

    # C : créée, toujours sans réponse.
    traiter_evenement(
        connection,
        _event(candidature_c, horodatage=datetime(2026, 1, 1, tzinfo=UTC)),
    )

    stats = calculer_statistiques(connection)

    assert stats.total_candidatures == 3
    assert stats.candidatures_avec_reponse == 2
    assert stats.taux_reponse == 2 / 3
    assert stats.delai_moyen_premiere_reponse_jours == 3.0  # moyenne de 2 et 4 jours


def test_candidature_creee_directement_avec_un_statut_de_reponse(connection):
    """Si une candidature est créée directement avec un statut autre que
    `envoyee` (l'API le permet), elle compte comme ayant reçu une réponse
    pour le taux de réponse, mais aucun délai n'est calculable puisqu'il
    n'y a pas eu de transition depuis `envoyee`."""

    candidature_id = "11111111-1111-1111-1111-111111111111"

    traiter_evenement(
        connection,
        _event(candidature_id, nouveau_statut=StatutCandidature.ENTRETIEN),
    )

    stats = calculer_statistiques(connection)

    assert stats.total_candidatures == 1
    assert stats.candidatures_avec_reponse == 1
    assert stats.taux_reponse == 1.0
    assert stats.delai_moyen_premiere_reponse_jours is None
