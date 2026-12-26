# observability/grafana

Dashboard Grafana (JSON versionné) de suivi applicatif.

## Contenu

`dashboard.json` : 7 panels répartis en 3 groupes, basés sur les
métriques réelles exposées par l'API (`api/src/metrics/`) et le
worker (`worker/src/worker/metrics.py`) :

| Panel                                   | Métrique(s) source                                         |
| ----------------------------------------- | -------------------------------------------------------- |
| Latence HTTP API (p50/p95/p99)           | `http_request_duration_seconds_bucket`                    |
| Taux d'erreurs 5xx (API)                 | `http_requests_total`                                     |
| Débit Kafka (worker)                     | `worker_messages_consommes_total`, `_dupliques_total`, `_erreurs_deserialisation_total` |
| Lag Kafka (worker)                       | `worker_kafka_consumer_lag_messages`                       |
| Taux de réponse des candidatures         | `worker_taux_reponse`                                      |
| Délai moyen avant première réponse       | `worker_delai_moyen_premiere_reponse_jours`                 |
| Disponibilité des services               | `up{job=~"api\|worker"}`                                   |

## Import dans Grafana

Le dashboard est exporté avec une source de données templatée
(`${DS_PROMETHEUS}`) : à l'import, Grafana demande de sélectionner
la source Prometheus à utiliser.

```bash
# Via l'interface : Dashboards → New → Import → coller le JSON ou
# charger le fichier observability/grafana/dashboard.json.

# Via l'API Grafana :
curl -X POST http://<grafana>/api/dashboards/import \
  -H "Content-Type: application/json" \
  -u <user>:<password> \
  -d '{
    "dashboard": '"$(cat dashboard.json)"',
    "overwrite": true,
    "inputs": [
      {"name": "DS_PROMETHEUS", "type": "datasource", "pluginId": "prometheus", "value": "<uid-de-la-source>"}
    ]
  }'
```

## Validation réalisée

Importé pour de vrai dans une instance Grafana locale (`grafana/grafana`,
conteneur jetable) avec une source de données Prometheus pointant
vers une instance Prometheus scrapant l'API et le worker réellement
démarrés :

- Import via `/api/dashboards/import` : `"imported": true`, aucune
  erreur.
- Les 7 panels sont correctement liés à la source de données
  importée.
- Chaque requête PromQL des panels, rejouée directement contre
  Prometheus, renvoie un résultat cohérent avec l'état réel observé
  (latence mesurée en millisecondes, débit Kafka après publication
  de messages de test, lag Kafka non nul pendant un rattrapage puis
  revenu à 0, `up` à 1 pour les deux services). Le panel de taux
  d'erreurs 5xx renvoie un résultat vide tant qu'aucune erreur 5xx
  ne s'est produite : comportement attendu d'un ratio sur une série
  absente, pas une anomalie.
