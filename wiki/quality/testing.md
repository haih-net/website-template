# Тесты и проверки

## Команды

| Команда                                                                    | Что проверяет                                                                                      |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `npm run types`                                                            | Генерация типов маршрутов и `tsc --noEmit`                                                         |
| `npm run lint`                                                             | ESLint                                                                                             |
| `npm test`                                                                 | Модульные тесты и тесты рядом с кодом; сборка, Docker и сервер не нужны                            |
| `npm run test:watch`                                                       | Модульные тесты в режиме наблюдения                                                                |
| `npm run test:coverage`                                                    | Покрытие (SEO и сервер)                                                                            |
| `npm run test:agents`                                                      | Тесты агента (`vitest.agents.config.cjs`)                                                          |
| `npm run test:integration`                                                 | Собирает сайт и проверяет SEO/SSR, конфигурацию мониторинга, доставку статистики и метрики GraphQL |
| `npm run test:integration:watch`                                           | Наблюдение за интеграционными тестами (нужна предварительная сборка)                               |
| `npm run test:integration:stack`                                           | HTTP, кеш и мониторинг на запущенном стеке предварительной проверки                                |
| `npm run e2e`                                                              | Playwright: `chromium` и `mobile-chromium`; сам собирает и запускает производственный сервер       |
| `npm run e2e:webkit`                                                       | Проект WebKit                                                                                      |
| `npm run test:search:live`                                                 | Платные живые проверки веб-поиска (нужны учётные данные)                                           |
| `npm run test:monitoring:failure`, `npm run test:monitoring:notifications` | Внедрение сбоев и уведомления; только явный запуск                                                 |

Один раз установите браузеры: `npx playwright install chromium` (на Linux также `npx playwright install-deps chromium`); WebKit необязателен.

Playwright использует порт 4317 и падает, если он занят. Для проверки существующего сервера или реального пути через прокси и кеш задайте `PLAYWRIGHT_BASE_URL` — тогда сборка и запуск сервера не выполняются:

    PLAYWRIGHT_BASE_URL=http://haih.localhost npm run e2e
    TEST_URL=http://haih.localhost MONITORING_TEST_URL=http://127.0.0.1:18080 GRAFANA_TEST_URL=http://127.0.0.1:13000 npm run test:integration:stack

Тесты стека требуют окружения предварительной проверки мониторинга, файла пароля Grafana и `TEST_URL`, проходящего через Traefik и Varnish. Если инфраструктура недоступна, набор падает, а не пропускает проверки молча.

## Где лежат тесты

- `tests/unit/` — модульные тесты общего назначения.
- `*.test.ts` / `*.test.tsx` рядом с кодом в `app/`; `*.test.ts` рядом с кодом в `server/`.
- `tests/integration/` — локальные интеграционные (сборка + изолированные слушатели).
- `tests/stack/` — проверки запущенного стека.
- `tests/e2e/*.spec.ts` — браузерные сценарии (вход, администрирование чата, ответы 404, статистика, навигация).
- `tests/storybook/*.spec.ts` — проверки историй Storybook; `tests/agents/`, `tests/live/`, `tests/monitoring/` — отдельные наборы.
- `tests/setup.ts` — общая настройка модульных тестов.

Браузерные тесты используют нейтральные данные или текущую конфигурацию вместо фиксированных доменов, фирменного оформления, заголовков статей или идентификаторов коммитов.

## Общая конфигурация Vitest

Все конфигурации Vitest вызывают `createTestConfig` из `vitest.shared.mjs`. Фабрика один раз загружает `vite.config.ts` и объединяет его псевдонимы (`app`, `server`), плагины и определения времени компиляции с настройками набора. Общие настройки разрешения модулей хранятся в `vite.config.ts`: одних `paths` TypeScript для Vitest недостаточно. При `VITEST=true` плагин React Router отключается.

Фабрика задаёт окружение Node, SQLite в памяти (`DATABASE_CLIENT=sqlite`, `DATABASE_FILENAME=:memory:`), тестовый `JWT_SECRET`, восстановление моков и пятисекундные тайм-ауты. Точки входа содержат только настройки своего набора и собственный полный список `test.include`:

- `vitest.config.cjs` — модульные тесты и тесты рядом с кодом, покрытие (SEO и `server/**/*.ts`);
- `vitest.integration.config.cjs` — локальные интеграционные, тайм-аут 15 секунд;
- `vitest.stack.config.cjs` — инфраструктурные, тайм-аут 90 секунд;
- `vitest.agents.config.cjs` — тесты агента (`tests/agents`), последовательный запуск, тайм-аут 300 секунд.

Повторный запуск интеграционных тестов на существующей сборке: `npx vitest run -c vitest.integration.config.cjs`.
