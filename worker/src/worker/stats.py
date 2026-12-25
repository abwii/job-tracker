from __future__ import annotations

from dataclasses import dataclass

import psycopg

from worker.events import StatutCandidature

SECONDES_PAR_JOUR = 86400


@dataclass(frozen=True)
class Statistiques:
    """Statistiques dérivées de `candidature_etats`.

    `taux_reponse` et `delai_moyen_premiere_reponse_jours` valent `None`
    quand ils ne peuvent pas être calculés (aucune candidature, ou aucune
    candidature n'ayant encore reçu de première réponse), plutôt qu'un 0
    qui laisserait croire à un taux ou un délai réellement nul."""

    total_candidatures: int
    candidatures_avec_reponse: int
    taux_reponse: float | None
    delai_moyen_premiere_reponse_jours: float | None


def calculer_statistiques(connection: psycopg.Connection) -> Statistiques:
    """Calcule le taux de réponse et le délai moyen avant première réponse.

    Le taux de réponse est la proportion de candidatures dont le statut
    actuel n'est plus `envoyee` (relance, entretien, refus ou offre), sur
    l'ensemble des candidatures connues du worker.

    Le délai moyen avant première réponse est la moyenne, en jours, du
    délai entre la création de chaque candidature et sa première
    transition hors du statut `envoyee`, pour les seules candidatures
    ayant effectivement reçu une telle réponse.
    """

    with connection.cursor() as cursor:
        cursor.execute("SELECT count(*) FROM candidature_etats")
        (total,) = cursor.fetchone()

        cursor.execute(
            "SELECT count(*) FROM candidature_etats WHERE statut_actuel != %s",
            (StatutCandidature.ENVOYEE.value,),
        )
        (avec_reponse,) = cursor.fetchone()

        cursor.execute(
            """
            SELECT avg(EXTRACT(EPOCH FROM (date_premiere_reponse - date_creation)))
            FROM candidature_etats
            WHERE date_premiere_reponse IS NOT NULL AND date_creation IS NOT NULL
            """
        )
        (delai_moyen_secondes,) = cursor.fetchone()

    taux_reponse = (avec_reponse / total) if total > 0 else None
    delai_moyen_jours = (
        float(delai_moyen_secondes) / SECONDES_PAR_JOUR
        if delai_moyen_secondes is not None
        else None
    )

    return Statistiques(
        total_candidatures=total,
        candidatures_avec_reponse=avec_reponse,
        taux_reponse=taux_reponse,
        delai_moyen_premiere_reponse_jours=delai_moyen_jours,
    )
