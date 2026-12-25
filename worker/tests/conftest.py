from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

import psycopg
import pytest
from dotenv import load_dotenv

from worker.db import ensure_schema

ENV_TEST_PATH = Path(__file__).resolve().parent.parent / ".env.test"


def pytest_configure(config: pytest.Config) -> None:
    if not ENV_TEST_PATH.exists():
        pytest.exit(
            "Fichier .env.test introuvable. Copier .env.test.example en .env.test "
            "(base de données dédiée aux tests, distincte de celle du développement) "
            "avant d'exécuter pytest.",
            returncode=1,
        )
    load_dotenv(ENV_TEST_PATH)


@pytest.fixture
def connection() -> Iterator[psycopg.Connection]:
    conn = psycopg.connect(
        host=os.environ["DB_HOST"],
        port=int(os.environ["DB_PORT"]),
        user=os.environ["DB_USERNAME"],
        password=os.environ["DB_PASSWORD"],
        dbname=os.environ["DB_DATABASE"],
    )
    ensure_schema(conn)

    with conn.cursor() as cursor:
        cursor.execute("TRUNCATE evenements_traites, candidature_etats")
    conn.commit()

    yield conn

    conn.close()
