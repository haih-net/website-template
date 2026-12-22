# Вход и регистрация

Поддерживаемые способы: пароль, кошелёк (MetaMask), Telegram, клиентский сертификат. Пользовательский JWT подписывается `JWT_SECRET` и передаётся в `Authorization: Bearer ...`.

## Пароль и приглашения

- `/signin` и `/signup`; пароли хранятся как bcrypt-хеш.
- Регистрация управляется `NEXT_PUBLIC_SITE_SIGNUP_STRATEGY`: `ANY` — открытая, `INVITE` — по токену приглашения, пустое значение запрещает регистрацию (форма и ссылки скрыты, `/signup` показывает отказ, мутация `signup` отклоняет запрос).
- Приглашения используют `REFERRER_TOKEN_TTL` (по умолчанию `1h`) и `JWT_SECRET`; ссылка вида `/signin?referrerToken=...`. Недействительные, отозванные или просроченные приглашения отклоняются даже в режиме `ANY`.
- Вход включается только явным `NEXT_PUBLIC_SITE_SIGNIN_ENABLED=true`; иначе кнопка входа скрыта, а `/signin` показывает сообщение о запрете.
- Политика читается сервером во время выполнения; публичные флаги встраиваются Vite при сборке.

## Кошелёк (MetaMask)

- Мутации `ethAccountNonce` и `authEthAccount`; таблицы `User`, `EthAccount`, `Token`; подпись проверяется через `ethers.verifyMessage`.
- Проверочный запрос действует пять минут и погашается транзакционно. Транзакция в блокчейне и RPC не требуются.
- Уже привязанный кошелёк входит независимо от стратегии регистрации; новому кошельку в режиме `INVITE` нужен действительный сохранённый JWT `Referrer`.
- Авторизованный пользователь может привязать новый кошелёк, но не может забрать кошелёк у другой учётной записи.
- Тесты: `server/schema/types/EthAccount/auth.test.ts`, `app/Custom/components/Auth/MetaMaskAuth/index.test.tsx`, `tests/e2e/signin.spec.ts`.

## Telegram

- `NEXT_PUBLIC_TELEGRAM_BOT_NAME` включает виджет входа; `TELEGRAM_BOT_TOKEN` остаётся на сервере и проверяет подписанные данные. Домен входа бота настраивается в Telegram.
- Тесты: `server/schema/types/Telegram/auth.test.ts`.

## Клиентский сертификат

- Traefik запрашивает необязательный клиентский сертификат при установлении HTTPS-соединения; посетитель может продолжить без него.
- Кнопка входа отправляет POST на тот же сайт и получает обычный JWT. Открытый ключ сверяется со списком `storage/client-certificate/authorized-keys.pem`.
- Привязка ключа — из профиля; каждый ключ привязывается один раз (повтор — HTTP 409). Вход с привязанным ключом даёт права учётной записи; заблокированным вход запрещён.
- Разрешённый, но не привязанный ключ создаёт первый sudo-профиль без пароля, только если в базе ещё нет пользователя `sudo`.
- Включается `VITE_CLIENT_CERT_LOGIN=true` (сборка + рантайм); маршрут Traefik генерируется `node scripts/configure-certificate-route.mjs --local` или с `--host <domain>`. Подробно — [docker/traefik/CERTIFICATE-LOGIN.md](../../docker/traefik/CERTIFICATE-LOGIN.md).
- Тесты: `npm test -- server/middleware/clientCertificate/index.test.ts`.
