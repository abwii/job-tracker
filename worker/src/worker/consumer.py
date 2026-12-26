from __future__ import annotations

import json
import logging

from confluent_kafka import Consumer, KafkaException, TopicPartition
from pydantic import ValidationError

from worker.config import Settings
from worker.db import ensure_schema, get_connection
from worker.events import StatusChangedEvent
from worker.metrics import (
    erreurs_deserialisation_total,
    messages_consommes_total,
    messages_dupliques_total,
    mettre_a_jour_lag,
    mettre_a_jour_statistiques,
)
from worker.processing import traiter_evenement
from worker.stats import calculer_statistiques

logger = logging.getLogger("worker")


class KafkaStatusChangedConsumer:
    """Consomme le topic `application.status.changed` avec commit manuel des
    offsets après traitement réussi : en cas de redémarrage après un crash
    survenu avant le commit, les derniers messages sont redistribués et
    retraités, mais `traiter_evenement` garantit qu'ils ne sont pas appliqués
    deux fois.

    Un message qui ne peut être désérialisé ou validé (JSON invalide, schéma
    pydantic non respecté) est journalisé puis ignoré (son offset est quand
    même commité) plutôt qu'envoyé vers une file de messages en échec : choix
    assumé par simplicité, documenté dans docs/decisions.md.
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._running = False
        self.consumer = Consumer(
            {
                "bootstrap.servers": settings.kafka_brokers,
                "group.id": settings.kafka_group_id,
                "auto.offset.reset": "earliest",
                "enable.auto.commit": False,
            }
        )

    def run(self) -> None:
        self._running = True
        self.consumer.subscribe([self.settings.kafka_topic_status_changed])

        connection = get_connection(self.settings)
        ensure_schema(connection)

        try:
            while self._running:
                message = self.consumer.poll(timeout=1.0)
                if message is None:
                    continue

                if message.error():
                    raise KafkaException(message.error())

                self._handle_message(connection, message)
                self.consumer.commit(message=message, asynchronous=False)
                self._actualiser_lag(message)
        finally:
            self.consumer.close()
            connection.close()

    def stop(self) -> None:
        self._running = False

    def _handle_message(self, connection, message) -> None:
        raw_value = message.value()
        try:
            payload = json.loads(raw_value)
            event = StatusChangedEvent.model_validate(payload)
        except (json.JSONDecodeError, ValidationError) as error:
            erreurs_deserialisation_total.inc()
            logger.error(
                "Message Kafka invalide, ignoré",
                extra={
                    "context": {
                        "error": str(error),
                        "raw_value": raw_value.decode("utf-8", errors="replace"),
                    }
                },
            )
            return

        est_nouveau = traiter_evenement(connection, event)

        if est_nouveau:
            messages_consommes_total.inc()
            stats = calculer_statistiques(connection)
            mettre_a_jour_statistiques(stats)
            logger.info(
                "Statistiques mises à jour",
                extra={
                    "context": {
                        "total_candidatures": stats.total_candidatures,
                        "candidatures_avec_reponse": stats.candidatures_avec_reponse,
                        "taux_reponse": stats.taux_reponse,
                        "delai_moyen_premiere_reponse_jours": (
                            stats.delai_moyen_premiere_reponse_jours
                        ),
                    }
                },
            )
        else:
            messages_dupliques_total.inc()

    def _actualiser_lag(self, message) -> None:
        """Met à jour la jauge de lag après chaque message traité et commité.

        Interroge le watermark à chaque message plutôt qu'à intervalle
        régulier : un aller-retour broker de plus par message est négligeable
        au débit attendu de cette application, et ce choix évite de maintenir
        un minuteur séparé. Voir docs/decisions.md (ADR-004).
        """
        partition = TopicPartition(message.topic(), message.partition())
        try:
            _low, high = self.consumer.get_watermark_offsets(
                partition, timeout=1.0, cached=False
            )
        except KafkaException as error:
            logger.warning(
                "Impossible de récupérer le watermark Kafka pour calculer le lag",
                extra={"context": {"partition": message.partition(), "error": str(error)}},
            )
            return

        mettre_a_jour_lag(message.partition(), high, message.offset())
