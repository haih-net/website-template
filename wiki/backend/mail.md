# Почта

- Общие настройки SMTP: `MAIL_FROM`, `MAIL_TO` (если не задан — используется `MAIL_FROM`), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_REQUIRE_TLS`.
- Общая функция `sendEmail` (`server/mail/sendEmail.ts`, шаблон — `server/mail/emailTemplate.ts`) принимает получателя, тему и текст. Без `SMTP_HOST` используются MX-записи получателя.
- Для локального MailHog отключайте обязательный TLS (`SMTP_REQUIRE_TLS=false`).
- Адрес сайта в письме берётся из `Origin`, при его отсутствии — из протокола запроса и `Host`.
- Переменные `FEEDBACK_*` больше не используются.
- Локальный контур (сайт → mailserver → MailHog) и проверка доставки описаны в [docker/mailserver/README.md](../../docker/mailserver/README.md).
- Проверка формы обратной связи в e2e: `tests/e2e/*` и `tests/monitoring/*`.
