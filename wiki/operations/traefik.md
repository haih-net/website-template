# Traefik

- Внешняя точка входа: терминация TLS и маршрутизация в разработке и производстве.
- Конфигурация: `docker/traefik/traefik.yml` (статическая: точки входа, провайдеры), `docker/traefik/dynamic/local/` (правила по умолчанию, включая HTTPS и вход по сертификату), `docker/traefik/dynamic/development/` (TLS и HMR для разработки), `docker/traefik/dynamic/prod/`.
- Локальный домен `haih.localhost` должен разрешаться в loopback; он добавлен в `server.allowedHosts` Vite.
- HMR проходит через Traefik по `wss://<host>/__vite_hmr`.
- Панель Traefik — `http://127.0.0.1:8088` (`TRAEFIK_DASHBOARD_PORT`).
- Вход по клиентскому сертификату: см. [CERTIFICATE-LOGIN.md](../../docker/traefik/CERTIFICATE-LOGIN.md) и [backend/auth.md](../backend/auth.md). Маршрут генерируется `node scripts/configure-certificate-route.mjs --local` или `--host <domain>`.
- Подробности конфигурации — [docker/traefik/README.md](../../docker/traefik/README.md).

## Локальные сертификаты

Сертификат и ключ кладутся в `docker/traefik/certs/localhost.crt` и `docker/traefik/certs/localhost.key` (в Git не попадают). Самоподписанный сертификат:

    openssl req -x509 -newkey rsa:2048 -nodes \
      -keyout docker/traefik/certs/localhost.key \
      -out docker/traefik/certs/localhost.crt -days 365 \
      -subj '/CN=haih.localhost' \
      -addext 'subjectAltName=DNS:haih.localhost,DNS:localhost,IP=127.0.0.1'
    chmod 600 docker/traefik/certs/localhost.key

Сертификат нужно принять в браузере или использовать сертификат локально доверенного центра сертификации для разработки.
