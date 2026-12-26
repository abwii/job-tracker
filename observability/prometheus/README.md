# observability/prometheus

Configuration de scrape des endpoints `/metrics` de l'API et du
worker, et règles d'alerte.

## Contenu

| Fichier                      | Contenu                                    |
| ------------------------------ | ------------------------------------------- |
| `prometheus.yml`               | Configuration globale et scrape (`api`, `worker`) |
| `rules/alerts.yml`             | Règles d'alerte                            |
| `rules/alerts_test.yml`        | Tests unitaires `promtool` des règles       |

Les cibles de `prometheus.yml` utilisent les noms de Service
Kubernetes (`api:3000`, `worker:9100`, voir `infra/k8s/`). Pour un
usage hors cluster (local, docker-compose), remplacer par les hôtes
réels (ex. `localhost:3000`, `localhost:9100`).

## Alertes

| Alerte                 | Condition                                            | Sévérité |
| ------------------------ | ------------------------------------------------------ | --------- |
| `TauxErreur5xxEleve`    | Plus de 5 % de réponses 5xx sur l'API pendant 5 min    | critical  |
| `LagKafkaAnormal`       | Plus de 1000 messages de lag sur une partition pendant 10 min | warning   |
| `ServiceIndisponible`   | `up == 0` pour l'API ou le worker pendant 2 min        | critical  |

Le lag Kafka (`worker_kafka_consumer_lag_messages`) est calculé et
exposé par le worker lui-même (voir `worker/src/worker/metrics.py`
et `docs/decisions.md`, ADR-004) : high watermark de la partition
moins le dernier offset traité, mis à jour après chaque message
commité.

## Validation réalisée

```bash
# Syntaxe de la configuration et des règles
docker run --rm --entrypoint promtool -v "$PWD:/etc/prometheus:ro" \
  prom/prometheus check config /etc/prometheus/prometheus.yml

# Tests unitaires des règles d'alerte (logique de déclenchement)
docker run --rm --entrypoint promtool -v "$PWD/rules:/rules:ro" \
  prom/prometheus test rules /rules/alerts_test.yml
```

Les deux commandes passent (`SUCCESS`). Scraping testé pour de vrai
avec une instance Prometheus locale contre l'API et le worker
réellement démarrés : les deux cibles remontent `up`, et les
requêtes PromQL de chaque panel du dashboard Grafana (latence,
débit, lag, statistiques) renvoient des valeurs cohérentes avec les
métriques observées (voir `observability/grafana/README.md`).
