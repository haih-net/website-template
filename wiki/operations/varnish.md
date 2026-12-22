# Varnish

- Производственная политика — `docker/varnish/default.vcl`: `/api` и не-GET/HEAD всегда `pass`, ответы не 200 не кешируются, статические расширения — `7d`, остальные успешные ответы — `1h`, `Cookie`/`Set-Cookie` не участвуют в кеше. Диагностические заголовки — `X-Cache`, `X-Cache-TTL`.
- Режим разработки — `docker/varnish/development.vcl`: только `pass` и `Cache-Control: no-store`.
- Требования к политике и инвалидации — в [architecture/caching.md](../architecture/caching.md). Текущие настройки сами по себе не подтверждают готовность к производственной эксплуатации: нужна явная политика обновления после публикации.
- Проверки поведения кеша — только на реальном стеке: `TEST_URL=http://haih.localhost npm run test:integration:stack` и `PLAYWRIGHT_BASE_URL=http://haih.localhost npm run e2e`. Стандартный локальный запуск сервера поведение Varnish не подтверждает.
