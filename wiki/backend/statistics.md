# Статистика и ошибки страниц

- Клиент: компонент `app/components/Statistics` (очередь `queue.ts`, домены `domains.ts`, статусы `status.ts`, транспорт `transport.ts`). События `page.viewed` и события чата (`chat.message.sent|received|error`) собираются в пакет `{ visitorId, tabId, events }` и отправляются мутацией `logStats`.
- Транспорт использует Apollo-мутацию с `keepalive`, `no-cache` и тайм-аутом 6,5 с; результат доставки — `accepted`, `retry`, `discard`, `disabled`.
- Сервер: `server/statistics.ts` проверяет пакет (идентификаторы — 24 hex-символа, ограничения длин URL, допустимые размеры) и сохраняет записи; `server/schema/statistics.ts` публикует мутацию `logStats`.
- События страниц со статусом `failed` дополнительно создают запись `PageError` (уникальность по `eventKey`, запись под блокировкой БД) — `server/schema/types/PageError/storage.ts`.
- `errorPageStatusCode` из `app/components/Statistics/status.ts` используется в корневом `Layout` для статуса резервной страницы ошибки.
- Домены нормализуются и кодируются (`domains.ts`, `punycode`, типовая декларация `punycode.d.ts`).

## Тесты

- Модульные: `app/components/Statistics/*.test.ts`, `server/statistics.chat.test.ts`.
- Интеграционные: `tests/integration/statistics.test.ts` (доставка статистики с изолированными слушателями).
- Браузерные: `tests/e2e/statistics.spec.ts`, `statistics-delivery.spec.ts`, `statistics-domains.spec.ts`, `statistics-errors.spec.ts`.
- Стек: `tests/stack/http.test.mjs` (доставка через реальный прокси и кеш).
