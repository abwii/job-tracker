from __future__ import annotations

from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field


class StatutCandidature(StrEnum):
    """Statuts partagés avec l'API (api/src/modules/candidatures/enums)."""

    ENVOYEE = "envoyee"
    RELANCE = "relance"
    ENTRETIEN = "entretien"
    REFUS = "refus"
    OFFRE = "offre"


class StatusChangedEvent(BaseModel):
    """Schéma du message publié par l'API sur le topic
    `application.status.changed` (voir api/src/kafka/status-changed-event.interface.ts)."""

    model_config = ConfigDict(populate_by_name=True)

    correlation_id: str = Field(alias="correlationId")
    candidature_id: str = Field(alias="candidatureId")
    ancien_statut: StatutCandidature | None = Field(alias="ancienStatut")
    nouveau_statut: StatutCandidature = Field(alias="nouveauStatut")
    horodatage: datetime
