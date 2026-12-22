# HTTP-сервер

Точка входа — `server/index.ts` (в производстве собирается esbuild в `build/node/index.js`, в разработке запускается `tsx watch` через `scripts/dev.ts`). Сервер построен на Express 5.

## Порядок обработки запроса

1. `await migrateDatabase(db)` и проверка соединения — до приёма запросов.
2. `setupClientCertificate(app, db)` — вход по клиентскому сертификату.
3. `setupSitemap(app)` — `/sitemap.xml`.
4. Чат по режиму агента (`resolveChatAgentMode()`): `legacy` → `server/chat`, `codex` → `server/codex`, `codex-run` → `server/codex/run`. Модуль подгружается динамически.
5. `imageResizerMiddleware` на `/images/resized/` и `/assets/images/`; `setupMedia(app)`.
6. `setupGraphqlMiddleware(app, httpServer)` — Apollo на `/api` (CORS, загрузка файлов, `express.json`), затем GraphiQL на `/graphiql` (бандлы собираются esbuild лениво, при первом запросе).
7. Отдача контента:
   - разработка: `createVite` в `middlewareMode` + `vite.middlewares`, затем `createRequestHandler` React Router, загружающий `virtual:react-router/server-build`;
   - производство: `express.static(shared, { dotfiles: "deny", index: false })`, `sirv(build/client, { extensions: [] })`, затем SSR-обработчик React Router. Запросы, пришедшие до готовности SSR-бандла, ждут его, а не получают 404.
8. `logRequestError` — журналирование ошибок запроса; `next(error)`.
9. `startMetricsServer()` (если задан `METRICS_PORT`), `setupShutdown(httpServer)`.

`trust proxy` включён, `x-powered-by` отключён. Сигналы `SIGINT`/`SIGTERM` запускают управляемое завершение: закрываются метрики, сигналинг звонков, GraphQL, Vite, БД; при зависании дольше 5 секунд — выход с кодом 1.

## Прочие детали

- WebSocket-сигналинг звонков поднимается на том же HTTP-сервере (`setupCallSignaling`).
- Файлы, загруженные пользователями, лежат в `uploads/`; статические публичные файлы — в `shared/` (в разработке их раздаёт плагин `serveShared` из `vite.config.ts`).
- В dev-режиме Vite игнорирует изменения в `server/database/data`, `build`, `shared`, `storage`, `uploads`, `docker` и запрещает доступ к `.env*`, сертификатам, `.git`, `storage`, данным БД и домашним каталогам Codex.
- Логи запросов и событий — JSON-строки через `logEvent` (`server/observability.ts`).
