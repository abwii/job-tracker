from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration du worker, chargée depuis les variables d'environnement
    (ou un fichier .env en développement local)."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    kafka_brokers: str = Field(default="localhost:9092")
    kafka_topic_status_changed: str = Field(default="application.status.changed")
    kafka_group_id: str = Field(default="job-tracker-worker")

    db_host: str = Field(default="localhost")
    db_port: int = Field(default=5432)
    db_username: str = Field(default="job_tracker")
    db_password: str = Field(default="")
    db_database: str = Field(default="job_tracker")

    log_level: str = Field(default="INFO")
    metrics_port: int = Field(default=9100)

    @property
    def kafka_brokers_list(self) -> list[str]:
        return [broker.strip() for broker in self.kafka_brokers.split(",") if broker.strip()]
