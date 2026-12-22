# Пользователи и профили

- `/users` и `/users/:userId` используют загрузчики React Router (`usersPageGetInitialProps`), операции Apollo из `app/gql/src` и расположенные рядом стили Linaria.
- `/signup` — регистрация с паролем с учётом политики приглашений и `USER_DEFAULT_STATUS` (по умолчанию `active`).
- `/panel/profile` — редактирование профиля, аватары, Markdown, изменение статуса администратором, привязка кошелька и сертификата, приглашения.
- Запросы `users`, `user`, `usersCount` требуют области `sudo` (`server/schema/types/User/resolvers/queries.ts`); `me` доступен без неё. Обновление профиля — `active`, изменение статуса и создание пользователей — `active` + `sudo`.
- `/confirm-contact` — подтверждение контактов (email), механика включается `VITE_CONTACT_CONFIRMATION_ENABLED=true` и настройками `CONTACT_CONFIRMATION_*`, `EMAIL_LOGIN_CODE_TTL_MINUTES`.

## Необязательные интеграции

- `NEXT_PUBLIC_CRYPTO_ENABLED=true` включает балансы, переводы и пополнения; `CRYPTO_CHAIN_ID`, `CRYPTO_RPC_URL`, `CRYPTO_USDT_CONTRACT_ADDRESS`, `PAYMENT_RECIPIENT_ADDRESS` настраивают платежи USDT (шесть знаков после запятой). Кошелёк переключается на сеть, которую вернул сервер; для зачисления нужны два подтверждения, настроенный токен и получатель и привязанный отправитель.
- `NEXT_PUBLIC_TELEGRAM_BOT_NAME` включает вход через Telegram (см. [auth.md](auth.md)).
- Данные ожидающего пополнения хранятся в браузере, чтобы проверку можно было повторить без нового платежа. Локальные тесты не подтверждают работу реального кошелька или вход через Telegram.

## Тесты

- `server/schema/types/User/access.test.ts`, `server/schema/tests/Chat.permissions.test.ts` — права доступа.
- `server/schema/types/Transaction/transactions.test.ts`, `Balance/topUp.test.ts` — балансы и платежи.
