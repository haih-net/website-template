# Мониторинг

- Установка общая для сайтов за одним Traefik; реестр сайтов — `docker/monitoring/sites.json`.
- Состав: Prometheus, Loki, Grafana Alloy, blackbox-exporter (внутренние пробы по каждому сайту), node-exporter, Alertmanager, Grafana; уведомления по почте и в Telegram необязательны.
- Метрики приложения отдаются по `METRICS_PORT` (в compose — `9464`) только внутри сети; запросы и логи приложения собираются через Docker-логи с метками `monitoring.logs` / `monitoring.site`.
- Настройка и проверки: [docker/monitoring/README.md](../../docker/monitoring/README.md); результаты и границы проверок — [verification.md](../../docker/monitoring/verification.md).
- Команды:
  - `npm run monitoring:configure` — генерация конфигурации;
  - `npm run test:integration:stack` — проверки стека (нужны `TEST_URL`, `MONITORING_TEST_URL`, `GRAFANA_TEST_URL`);
  - `npm run test:monitoring:failure`, `npm run test:monitoring:notifications` — внедрение сбоев и уведомления; только явный запуск, в автоматический поиск тестов не входят.
- Фильтрация запросов отложена.
