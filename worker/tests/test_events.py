from __future__ import annotations

import pytest
from pydantic import ValidationError

from worker.events import StatusChangedEvent, StatutCandidature

PAYLOAD_VALIDE = {
    "correlationId": "corr-1",
    "candidatureId": "11111111-1111-1111-1111-111111111111",
    "ancienStatut": None,
    "nouveauStatut": "envoyee",
    "horodatage": "2026-12-01T10:00:00Z",
}


def test_payload_valide_est_accepte():
    event = StatusChangedEvent.model_validate(PAYLOAD_VALIDE)

    assert event.correlation_id == "corr-1"
    assert event.candidature_id == "11111111-1111-1111-1111-111111111111"
    assert event.ancien_statut is None
    assert event.nouveau_statut == StatutCandidature.ENVOYEE


def test_payload_avec_ancien_statut_est_accepte():
    event = StatusChangedEvent.model_validate(
        {**PAYLOAD_VALIDE, "ancienStatut": "envoyee", "nouveauStatut": "entretien"}
    )

    assert event.ancien_statut == StatutCandidature.ENVOYEE
    assert event.nouveau_statut == StatutCandidature.ENTRETIEN


def test_statut_hors_enum_est_rejete():
    with pytest.raises(ValidationError) as excinfo:
        StatusChangedEvent.model_validate({**PAYLOAD_VALIDE, "nouveauStatut": "inconnu"})

    erreurs = excinfo.value.errors()
    assert any(e["loc"] == ("nouveauStatut",) and e["type"] == "enum" for e in erreurs)


@pytest.mark.parametrize(
    "champ_manquant",
    ["correlationId", "candidatureId", "ancienStatut", "nouveauStatut", "horodatage"],
)
def test_champ_requis_manquant_est_rejete(champ_manquant):
    payload = {k: v for k, v in PAYLOAD_VALIDE.items() if k != champ_manquant}

    with pytest.raises(ValidationError) as excinfo:
        StatusChangedEvent.model_validate(payload)

    erreurs = excinfo.value.errors()
    assert any(e["loc"] == (champ_manquant,) and e["type"] == "missing" for e in erreurs)


def test_horodatage_malforme_est_rejete():
    with pytest.raises(ValidationError) as excinfo:
        StatusChangedEvent.model_validate({**PAYLOAD_VALIDE, "horodatage": "pas-une-date"})

    erreurs = excinfo.value.errors()
    assert any(e["loc"] == ("horodatage",) for e in erreurs)
