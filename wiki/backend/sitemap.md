# Sitemap, robots и индексация

- `/sitemap.xml` (`server/sitemap/index.ts`) строится из `/` и записей `KBConcept` с `visibility != unpublished`: URI берётся из `KBConcept.uri`, затем из `SiteRoute.path`, затем `/concepts/:id`. Пути `/calls` и `/docs` исключаются; ответ отдаётся с `Cache-Control: no-store`.
- `public/robots.txt` закрывает `/calls`, `/docs`, `/signin`, `/signup`, `/panel`, `/admin-panel`.
- `README.md` (раздел «Индексация звонков и документации») фиксирует поведение шаблона: пункты «Видеозвонки» и «Документация» показываются в меню только пользователям с `sudo === true`, страницы `noindex` и исключены из sitemap даже при ссылках из базы. Включение индексации — отдельная задача конечного проекта с согласованным обновлением метаданных, sitemap, меню и тестов.
- Тесты: `server/sitemap/index.test.ts`, `tests/integration/seo.test.mjs`, `tests/e2e/navigation.spec.ts`.
