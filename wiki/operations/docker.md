# Docker Compose

- Файлы: `docker/compose.yaml` (база), `docker/compose.dev.yaml` (разработка), `docker/compose.prod.yaml` (производство). Переменные — `docker/.env` (пример: `docker/.env.example`).
- Разработка: `docker compose -f compose.yaml -f compose.dev.yaml up -d --build app varnish traefik`.
- Производство: `docker compose -f compose.yaml -f compose.prod.yaml up -d`.

## Сервисы

`app`, `codex` (профиль `codex-server`), `supabase` (PostgreSQL), `traefik`, `varnish`, мониторинг (`prometheus`, `loki`, `alloy`, `blackbox`, `node-exporter`, `alertmanager`, `grafana`), почта (`mailserver`, `mailhog`).

## Образ приложения

- Многостадийная сборка (`Dockerfile`): `dependencies` → `development` → `build` → `production`.
- `build` выполняет `npm run generate:types && npm run types && npm run build`.
- `production` ставит только production-зависимости, копирует `build`, `scripts/create-admin.mjs` и файлы `server/database`, устанавливает Codex.
- Публичные флаги (`VITE_CLIENT_CERT_LOGIN`, `VITE_CHAT_AGENT`, `VITE_CONTACT_CONFIRMATION_ENABLED`, `NEXT_PUBLIC_SITE_SIGNUP_STRATEGY`, `NEXT_PUBLIC_SITE_SIGNIN_ENABLED`, `NEXT_PUBLIC_CRYPTO_ENABLED`, `NEXT_PUBLIC_TELEGRAM_BOT_NAME`, `PUBLIC_AUTH_PROVIDERS_METAMASK_ENABLED`) передаются как `build args` и вшиваются в клиентский бандл через `define` в `vite.config.ts` — их изменение требует пересборки образа (`--build`); `env_file` на уже собранный клиент не влияет. `NEXT_PUBLIC_SITE_SIGNUP_STRATEGY` дополнительно читается сервером в рантайме.

## Права и тома

- Контейнер `app` работает от `APP_UID:APP_GID` (по умолчанию `1000:1000`). На серверах, где сайты работают от `root`, задают `0:0`; при изменении пересоберите образ.
- Монтируются: `.codex` (`CODEX_RUN_HOME_PATH`), `CODEX_HOME_PATH`, `shared`, `uploads`, `storage`, `server/database/data`. Существующие каталоги должны быть созданы заранее от нужного пользователя: Docker создаёт отсутствующие каталоги от `root`.
- Сеть: внешняя сеть из `NETWORK_NAME` в `docker/.env`. У сервиса `app` есть сетевой псевдоним `haih-site-origin` — на него смотрят Varnish и Traefik.
- Сервисы пишут логи в `json-file` (10 МБ × 3) с метками `monitoring.logs=true` и `monitoring.site=haih.site`.
- В `app` заданы `METRICS_HOST=0.0.0.0` и `METRICS_PORT=9464` — метрики доступны только внутри сети.
