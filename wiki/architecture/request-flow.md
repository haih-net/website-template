# Окружения и путь запроса

## Путь запроса в разработке

    Браузер -> Traefik (TLS) -> Varnish (pass) -> Node.js + middleware Vite -> исходные файлы
    Браузер -> Traefik (WSS /__vite_hmr) -> Node.js + Vite WebSocket

- `npm run dev` запускает `scripts/dev.ts`: он подбирает свободный порт (`scripts/devPort.ts`), затем `tsx watch server/index.ts`.
- Vite работает в режиме middleware внутри того же HTTP-сервера Node; HMR-WebSocket подключается к тому же слушателю по пути `/__vite_hmr`. Отдельный порт HMR и жёстко заданный домен не нужны: браузер берёт хост, порт и протокол из URL страницы (`wss://` для HTTPS).
- Прямой доступ в разработке (`APP_PORT`, по умолчанию 3001) обходит Varnish. Разработка может намеренно идти и через Varnish для исследования кеширования — сама по себе такая схема не является ошибкой конфигурации. Для каждой проверки выбирай подходящую точку доступа.
- `docker/varnish/development.vcl` всегда возвращает `pass` и выставляет `Cache-Control: no-store`, чтобы производственный кеш не скрывал изменения в разработке.

## Путь запроса в производстве

    Браузер -> Traefik -> Varnish -> HTTP-сервис Node.js -> артефакты сборки

- `npm run build` = `react-router build` (клиент + серверный SSR-бандл) + `esbuild server/index.ts` → `build/node/index.js`.
- `npm start` запускает `build/node/index.js`. Сервер отдаёт `build/client` (sirv) и `shared` (express.static), затем поднимает React Router SSR; подробности — [backend/http-server.md](../backend/http-server.md).
- Сервер разработки Vite не является производственным сервером. Предварительная проверка производственной версии делается с реальными артефактами сборки и производственным путём запроса (см. `npm run test:integration:stack`, [quality/testing.md](../quality/testing.md)).

## Порты

| Режим                | Сервис                          | По умолчанию | Переменная                     |
| -------------------- | ------------------------------- | ------------ | ------------------------------ |
| Локальный            | Vite/Node.js                    | 3000         | `PORT`                         |
| Docker: разработка   | Traefik HTTP                    | 8080         | `SITE_PORT`                    |
| Docker: разработка   | Traefik HTTPS                   | 8443         | `SITE_PORT_HTTPS`              |
| Docker: разработка   | Панель Traefik                  | 8088         | `TRAEFIK_DASHBOARD_PORT`       |
| Docker: разработка   | Прямой доступ к приложению      | 3001         | `APP_PORT`                     |
| Docker: производство | Traefik HTTP                    | 80           | `SITE_PORT`                    |
| Docker: производство | Traefik HTTPS                   | 443          | `SITE_PORT_HTTPS`              |
| Метрики              | HTTP-сервер метрик              | —            | `METRICS_PORT`, `METRICS_HOST` |
| Playwright           | Производственный сервер для e2e | 4317         | —                              |
| Storybook            | dev-сервер                      | 6006         | —                              |

`APP_PORT` меняет только порт на хосте: внутри контейнера сохраняется `PORT=3000`. Не предполагай, что порты свободны, и не изменяй посторонние сервисы.

## Сборка и артефакты

- Ресурсы сборки по умолчанию кладутся в `assets`; каталог меняется через `BUILD_ASSETS_DIR`.
- Артефакты сборки: клиентские ресурсы — `build/client`, серверный SSR-бандл — `build/server/index.js`, серверный процесс — `build/node/index.js`.
- Производственный образ (`Dockerfile`, стадия `production`) содержит только `build`, `package.json`/`node_modules` без dev-зависимостей, `scripts/create-admin.mjs`, файлы `server/database` и установленный Codex.
- Публичные флаги (`NEXT_PUBLIC_*`, `VITE_*`) встраиваются при сборке — после их изменения нужна пересборка.
