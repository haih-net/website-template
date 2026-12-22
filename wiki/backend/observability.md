# Наблюдаемость и мониторинг

- События пишутся JSON-строками через `logEvent(level, event, fields)` в `server/observability.ts` (например `chat_mode`, `graphql_ready`, `ssr_ready`, `shutdown`).
- Метрики Prometheus (`@prometheus-io/client`): реестр `haih_*`, счётчик `haih_graphql_errors_total{kind}` учитывает ошибки GraphQL, включая ответы с HTTP 200 (плагин `graphqlObservability`).
- HTTP-сервер метрик запускается только при заданном `METRICS_PORT` (хост — `METRICS_HOST`, по умолчанию `127.0.0.1`) и отдаёт `/metrics` с `Cache-Control: no-store`; остальные пути — 404.
- Ошибки разработки и запросов пишутся `logDevError` (`server/errorLogging.ts`).
- Стек мониторинга: Prometheus, Loki, Grafana Alloy, blackbox-exporter, node-exporter, Alertmanager, Grafana — сервисы в `docker/compose.yaml`, конфигурация в `docker/monitoring/`.
- Установка общая для сайтов за одним Traefik и использует явный реестр сайтов (`docker/monitoring/sites.json`). Уведомления по почте и в Telegram необязательны.
- Подробности и проверки: [docker/monitoring/README.md](../../docker/monitoring/README.md), результаты — в [verification.md](../../docker/monitoring/verification.md). Фильтрация запросов отложена.
- Команды: `npm run monitoring:configure`, `npm run test:integration:stack`, `npm run test:monitoring:failure`, `npm run test:monitoring:notifications`.
