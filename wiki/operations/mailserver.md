# Почта в Docker

- Локальный контур «сайт → mailserver → MailHog» и проверка доставки описаны в [docker/mailserver/README.md](../../docker/mailserver/README.md).
- Порты и параметры задаются в `docker/.env` (`MAIL_*`, `MAILHOG_HTTP_PORT=8025`, `MAILHOG_SMTP_PORT=1025`); для локального MailHog отключите обязательный TLS (`SMTP_REQUIRE_TLS=false`).
- Внешний SMTP-провайдер и производственный mailserver описаны в том же документе; каталоги данных исключены из Git и контекста сборки.
- Прикладная сторона (настройки, `sendEmail`, ошибки доставки) — в [backend/mail.md](../backend/mail.md).
