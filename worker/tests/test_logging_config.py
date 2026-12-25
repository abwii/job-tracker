from __future__ import annotations

import json
import logging

from worker.logging_config import JsonFormatter, configure_logging


def _record(level: int, message: str) -> logging.LogRecord:
    return logging.LogRecord(
        name="worker",
        level=level,
        pathname=__file__,
        lineno=1,
        msg=message,
        args=(),
        exc_info=None,
    )


def test_json_formatter_produit_une_ligne_json_avec_les_champs_attendus():
    payload = json.loads(JsonFormatter().format(_record(logging.INFO, "un message")))

    assert payload["level"] == "INFO"
    assert payload["logger"] == "worker"
    assert payload["message"] == "un message"
    assert "timestamp" in payload
    assert "context" not in payload


def test_json_formatter_inclut_le_contexte_fourni():
    record = _record(logging.ERROR, "erreur")
    record.context = {"cle": "valeur"}

    payload = json.loads(JsonFormatter().format(record))

    assert payload["context"] == {"cle": "valeur"}


def test_configure_logging_definit_le_niveau_et_un_seul_handler_json():
    configure_logging("DEBUG")

    root_logger = logging.getLogger()

    assert root_logger.level == logging.DEBUG
    assert len(root_logger.handlers) == 1
    assert isinstance(root_logger.handlers[0].formatter, JsonFormatter)
