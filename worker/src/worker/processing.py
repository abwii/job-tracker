from __future__ import annotations

import logging

import psycopg

from worker.events import StatusChangedEvent

logger = logging.getLogger("worker")


def traiter_evenement(connection: psycopg.Connection, event: StatusChangedEvent) -> bool:
    """Applique un événement `application.status.changed` de façon idempotente.

    L'idempotence repose sur une table de déduplication par `correlation_id` :
    si l'événement a déjà été traité (même en cas de redistribution Kafka
    après un redémarrage avant commit d'offset), il est ignoré sans toucher
    à l'état dérivé.

    Retourne True si l'événement a été traité (nouveau), False s'il s'agit
    d'un doublon déjà traité.
    """

    with connection.cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO evenements_traites (correlation_id)
            VALUES (%s)
            ON CONFLICT (correlation_id) DO NOTHING
            """,
            (event.correlation_id,),
        )
        est_nouveau = cursor.rowcount == 1

        if est_nouveau:
            cursor.execute(
                """
                INSERT INTO candidature_etats (candidature_id, statut_actuel, mis_a_jour_le)
                VALUES (%s, %s, %s)
                ON CONFLICT (candidature_id) DO UPDATE
                SET statut_actuel = EXCLUDED.statut_actuel,
                    mis_a_jour_le = EXCLUDED.mis_a_jour_le
                """,
                (event.candidature_id, event.nouveau_statut.value, event.horodatage),
            )

    connection.commit()

    contexte = {
        "correlation_id": event.correlation_id,
        "candidature_id": event.candidature_id,
        "nouveau_statut": event.nouveau_statut.value,
    }

    if est_nouveau:
        logger.info("Événement de changement de statut traité", extra={"context": contexte})
    else:
        logger.info("Événement déjà traité, ignoré (idempotence)", extra={"context": contexte})

    return est_nouveau
