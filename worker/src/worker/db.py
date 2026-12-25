from __future__ import annotations

import psycopg

from worker.config import Settings

# Schéma propre au worker, distinct de celui géré par les migrations
# TypeORM de l'API : une simple création idempotente au démarrage suffit
# pour ces deux tables internes (pas de migrations versionnées nécessaires
# ici, le worker ne possède aucune donnée métier, seulement son état dérivé).
SCHEMA = """
CREATE TABLE IF NOT EXISTS evenements_traites (
    correlation_id TEXT PRIMARY KEY,
    traite_le TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS candidature_etats (
    candidature_id UUID PRIMARY KEY,
    statut_actuel TEXT NOT NULL,
    date_creation TIMESTAMPTZ,
    date_premiere_reponse TIMESTAMPTZ,
    mis_a_jour_le TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE candidature_etats ADD COLUMN IF NOT EXISTS date_creation TIMESTAMPTZ;
ALTER TABLE candidature_etats ADD COLUMN IF NOT EXISTS date_premiere_reponse TIMESTAMPTZ;
"""


def get_connection(settings: Settings) -> psycopg.Connection:
    return psycopg.connect(
        host=settings.db_host,
        port=settings.db_port,
        user=settings.db_username,
        password=settings.db_password,
        dbname=settings.db_database,
    )


def ensure_schema(connection: psycopg.Connection) -> None:
    with connection.cursor() as cursor:
        cursor.execute(SCHEMA)
    connection.commit()
