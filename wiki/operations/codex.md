# Codex в Docker

- Сервис `codex` в `docker/compose.yaml` (профиль `codex-server`), образ `${CODEX_IMAGE:-local/codex:npm-0.177.4-r1}`, публикует порт 4500 только внутри сети (`CODEX_SERVER_URL=ws://<project>-codex-1:4500`).
- Приложение работает с Codex в режимах `codex` и `codex-run` (см. [backend/chat.md](../backend/chat.md)). В `compose.yaml` заданы `CODEX_HOME=/app/.codex`, `CODEX_SERVER_URL`, `CODEX_TRANSPORT_TOKEN_FILE=/codex/home/transport-token`, `CODEX_SESSION_DIRECTORY=/codex/home/website-sessions`.
- Режимы установки (`npm` и `source`), первая установка, права на каталоги, несколько проектов, общий кеш сборки, подключение и проверка, настройка через home (примеры Polza и OpenRouter) — в [docker/codex/README.md](../../docker/codex/README.md).
- Транспортный токен и сессии лежат в `CODEX_HOME_PATH` (по умолчанию `docker/codex/home/default`) и не попадают в Git.
