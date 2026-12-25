from __future__ import annotations

import logging

from worker.config import Settings
from worker.consumer import KafkaStatusChangedConsumer
from worker.logging_config import configure_logging
from worker.metrics import demarrer_serveur_metrics

logger = logging.getLogger("worker")


def main() -> None:
    settings = Settings()
    configure_logging(settings.log_level)

    logger.info(
        "Worker démarré",
        extra={
            "context": {
                "kafka_brokers": settings.kafka_brokers_list,
                "kafka_topic": settings.kafka_topic_status_changed,
                "kafka_group_id": settings.kafka_group_id,
                "db_host": settings.db_host,
                "db_port": settings.db_port,
                "db_database": settings.db_database,
            }
        },
    )

    demarrer_serveur_metrics(settings.metrics_port)
    logger.info("Serveur de métriques démarré", extra={"context": {"port": settings.metrics_port}})

    consumer = KafkaStatusChangedConsumer(settings)
    try:
        consumer.run()
    except KeyboardInterrupt:
        logger.info("Arrêt du worker demandé")
        consumer.stop()


if __name__ == "__main__":
    main()
