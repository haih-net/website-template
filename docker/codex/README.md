# Codex в Docker

Каталог соответствует сервису `codex` в Compose. Образ можно собрать двумя
способами, режим выбирается аргументом сборки `CODEX_INSTALL_MODE`:

- `npm` — обычный режим: глобальная установка опубликованного пакета
  `@openai/codex` указанной версии. Rust, исходники и Cargo-кеш не нужны.
- `source` — тяжёлый режим для разработки: сборка `codex` и
  `codex-code-mode-host` из исходников по закреплённому SHA.

По умолчанию Compose использует `npm`. Предварительно компилировать программу на
хосте или класть её в `bin` в обоих режимах не требуется.

Сервис `codex` включён в профиль `codex-server` и нужен только старому режиму
`VITE_CHAT_AGENT=codex`. Режим `codex-run` запускает `app-server` процессом
внутри контейнера приложения; бинарник копируется в образ приложения из того же
`CODEX_IMAGE`. Для запуска отдельного сервиса используйте
`docker compose --profile codex-server up`.

Для `codex-run` общий home по умолчанию — `.codex` в корне проекта. На хосте
он задаётся через `CODEX_HOME=.codex`, в контейнере монтируется в
`/app/.codex`. Каталог на хосте можно переопределить через
`CODEX_RUN_HOME_PATH` (по умолчанию `../.codex` относительно `docker/`).
Старый режим `codex` по-прежнему использует отдельный `CODEX_HOME_PATH`.

## Режим npm

Стадия `builder-npm` на `node:22.22.3-bookworm-slim` выполняет

```sh
npm install --global "@openai/codex@${CODEX_NPM_VERSION}"
```

Платформенный пакет (`codex-linux-x64` или `codex-linux-arm64`) содержит
`codex`, `codex-code-mode-host`, `bwrap`, `rg` и ресурсы голосового хоста.
Вендорский каталог копируется в `/opt/codex/vendor/<target>/`, а в
`/usr/local/bin` создаются ссылки на обе основные программы. Раскладка
сохраняется, чтобы Codex находил соседний каталог `codex-resources`.

Версия пакета задаётся `CODEX_NPM_VERSION`. Это версия поставки npm, а не номер
коммита исходников. `codex --version` сообщает версию установленного пакета:
для `@openai/codex@0.177.4` — `codex-cli 0.177.4`.

## Режим source

Исходники берутся из `https://github.com/openai/codex.git` по полному SHA
`727283cea5ba30e8cf8bbac6b68a03a4d91cf1b7`. Это ревизия ранее использованной
лабораторной сборки `home-session-stock`. Сборка использует Rust 1.95.0,
`Cargo.lock` и `cargo build --locked --release`.

В отдельной стадии собираются `codex` и `codex-code-mode-host`. Для второго
используется штатный Python-модуль выбранной ревизии, который скачивает
подготовленные V8-артефакты и проверяет их контрольные суммы. Сам V8 здесь
не компилируется из исходников. В итоговый Debian Bookworm образ попадают
обе программы после `strip` и системные библиотеки; Rust, исходники и `target`
остаются в сборочной стадии и кеше.

Code Mode требует вторую программу рядом с Codex. Её наличие не включает
Code Mode в профиле автоматически. Текущий минимальный профиль его отключает.
Для иных инструментов могут понадобиться дополнительные программы в runtime;
этот образ не является универсальной средой разработки для всех проектов.

## Первая установка

Для режима `npm` нужны Docker с BuildKit, Docker Compose v2 и доступ к Docker
Hub и npm. Для режима `source` дополнительно нужны GitHub, реестр Cargo и
достаточное место для компиляции. Лабораторный `target` на момент проверки
занимал 9,4 ГБ; это не верхняя граница. Дополнительно нужны место для
исходников, образов, V8 и конечных программ, а также память для Rust и
линковщика. На хосте Rust и Cargo не нужны.

Все команды ниже выполняются из корня репозитория сайта.
Настройте `docker/.env` по `docker/.env.example`, в частности уникальный
`COMPOSE_PROJECT_NAME`, `VITE_CHAT_AGENT=codex`, ключ провайдера и режим:

```dotenv
CODEX_INSTALL_MODE=npm
CODEX_NPM_VERSION=0.177.4
CODEX_IMAGE=local/codex:npm-0.177.4-r1
CODEX_HOME_PATH=./codex/home/polza
```

`CODEX_HOME_PATH` — путь на хосте относительно `docker/` либо абсолютный путь.
`docker/codex/home/` содержит отдельные профили: `default/`, `openrouter/`,
`polza/` и другие. По умолчанию Compose монтирует профиль `default/`, если
`CODEX_HOME_PATH` не задан; текущая установка использует `polza/`. Путь внутри
контейнеров остаётся `/codex/home`.
Подготовьте в выбранном профиле:

- `config.toml` — настройки провайдера, модели и возможностей;
- `model-catalog.json` — каталог моделей, если он указан в конфигурации;
- `auth.json` — учётные данные ChatGPT, если используется этот провайдер;
- `transport-token` — отдельный случайный токен WebSocket для этого проекта;
- `website-sessions/` — доступный на запись каталог связей посетителей с сессиями.

### Права на каталоги

Контейнер `app` по умолчанию запускается от `APP_UID:APP_GID` (`1000:1000`) и
запускает `codex app-server` дочерним процессом. Если предполагается запуск от
имени пользователя, создавайте каталоги bind-монтирования заранее от этого же
пользователя. Docker создаёт отсутствующие каталоги от `root`, после чего
приложение и Codex не смогут в них писать. Это относится к `CODEX_RUN_HOME_PATH`
(`.codex`), `CODEX_HOME_PATH` для старого режима, `website-sessions` и остальным
томам `app`: `shared`, `uploads`, `storage`, `server/database/data`. Например:

```sh
mkdir -p docker/codex/home/polza/website-sessions
chown -R "$(id -u):$(id -g)" docker/codex/home/polza
```

При изменении `APP_UID`/`APP_GID` пересоберите образ `app`: пользователь
создаётся на этапе сборки. Файлы, созданные раньше от `root`, пользователь
перезаписать не сможет; для существующего окружения один раз смените владельца.

Профиль не создаётся при сборке образа. Не копируйте историю чужого проекта.
Авторизация, скопированная из другого профиля, не синхронизируется с ним.

Для нового home, в котором ещё нет transport-token:

```sh
mkdir -p docker/codex/home/polza/website-sessions
(umask 077; set -C; openssl rand -hex 32 > docker/codex/home/polza/transport-token)
```

Команда откажется перезаписывать существующий токен. Не меняйте его независимо
от клиентов. Приложение и Codex монтируют один home в `/codex/home`, поэтому
читают один и тот же файл. Права должны позволять обоим процессам читать
настройки и токен и записывать свои данные. Home исключён из Git, контекста
сборки, форматирования и раздачи через Vite.

Соберите образ один раз и запустите сервис:

```sh
docker compose --env-file docker/.env -f docker/compose.yaml build codex
docker compose --env-file docker/.env -f docker/compose.yaml -f docker/compose.prod.yaml up -d --no-build --no-deps codex
```

Для сборки из исходников переключите режим и тег. Аргументы Compose берутся из
`docker/.env`, переменные shell имеют приоритет:

```sh
CODEX_INSTALL_MODE=source \
CODEX_IMAGE=local/codex:727283cea5ba30e8cf8bbac6b68a03a4d91cf1b7-r2 \
docker compose --env-file docker/.env -f docker/compose.yaml build codex
```

После настройки `VITE_CHAT_AGENT=codex` пересоберите frontend и перезапустите
приложение штатным способом проекта. Сам запуск Codex режим виджета не меняет.

## Несколько проектов

Задайте одинаковый `CODEX_IMAGE` во всех проектах на одном Docker-хосте.
Сборка одного проекта создаёт образ с этим общим тегом; остальные запускаются
с `--no-build`. У каждого проекта должны быть собственные `COMPOSE_PROJECT_NAME`
и home. Слои образа общие, контейнеры и данные отдельных проектов независимы.
Образ не содержит credentials, transport-token или историю.

В Compose используется `pull_policy: never`: локальный образ собирается явно,
попыток скачать `local/codex` из Docker Hub нет. На другом сервере либо соберите
тот же образ, либо перенесите готовый через `docker save` / `docker load`.
При использовании собственного registry задайте его имя в `CODEX_IMAGE` и
предварительно выполните `docker pull` на целевом сервере.

Не перезаписывайте прежний тег новым содержимым. Меняйте `CODEX_NPM_VERSION` и
`CODEX_IMAGE` вместе для режима `npm`; для режима `source` вместе меняйте
`CODEX_REVISION` и `CODEX_IMAGE`. Тег должен явно показывать режим
(`npm-0.177.4-r1` или `<sha>-r2`). При изменении Dockerfile увеличивайте суффикс
тега (`r1`, `r2`, …), даже если версия пакета или SHA Codex остались прежними.
Тег сам по себе не проверяет соответствие содержимого. Версия пакета или ревизия
записывается в OCI label. При обновлении проверяйте совместимость профиля,
протокола app-server и выбранного режима сборки.

## Общий кеш сборки

Кеш BuildKit относится только к режиму `source`. Он сохраняет отдельно:

- скачанные registry- и Git-зависимости Cargo;
- V8-артефакты с разделением по архитектуре;
- `target` с разделением по Debian Bookworm, Rust 1.95.0 и архитектуре.

Идентификаторы кешей не содержат имя Compose-проекта: разные проекты на одном
builder используют их повторно. Для параллельных сборок задано `sharing=locked`.
Компиляция и копирование результата в `/out` идут в одном `RUN`, пока блокировка
ещё удерживается. Следующая сборка не может подменить бинарник перед копированием.

При неизменных входных файлах Docker может повторно использовать весь слой.
Когда слой приходится пересобирать, Cargo использует подходящие артефакты из
кеша `target`. Изменение features, компилятора или зависимостей может потребовать
перекомпиляции. При смене toolchain или базовой системы обновляйте также ID кеша
`target` в Dockerfile.

Кеш ограничен конкретным BuildKit builder. Другой builder или сервер не получает
его автоматически; одинакового `id` для этого недостаточно. Очистка кеша Docker
может удалить эти данные. Сборка должна работать и с пустым кешем. Экспорт кеша
слоёв не следует считать переносом содержимого cache mounts.

Режим `npm` эти cache mounts не использует и не требует Rust-сборки.

## Подключение и проверка

Внутри Compose приложение обращается к
`ws://${COMPOSE_PROJECT_NAME}-codex-1:4500` — полному имени контейнера.
Production-конфигурация не публикует этот порт на хосте. Для разработки добавьте
`-f docker/compose.dev.yaml`: порт публикуется только на `127.0.0.1`, по умолчанию 14500. Для нескольких проектов на хосте задайте разные `CODEX_PORT`.

Для приложения, запущенного на хосте, в корневом `.env`:

```dotenv
CODEX_SERVER_URL=ws://127.0.0.1:14500
CODEX_TRANSPORT_TOKEN_FILE=docker/codex/home/polza/transport-token
CODEX_SESSION_DIRECTORY=docker/codex/home/polza/website-sessions
```

После переноса home пересоздайте существующие контейнеры: изменение пути в
Compose не меняет mount уже работающего контейнера.

```sh
docker compose --env-file docker/.env -f docker/compose.yaml config --quiet
docker compose --env-file docker/.env -f docker/compose.yaml run --rm --no-deps --entrypoint codex codex --version
docker compose --env-file docker/.env -f docker/compose.yaml logs --tail=50 codex
```

Dockerfile проверяет запуск `codex --version`, наличие host-программы и отсутствие
неразрешённых динамических библиотек. Это не проверка авторизации или полноценного
диалога. После запуска проверьте ответ в виджете и возобновление диалога; если
включаете Code Mode, отдельно проверьте выполнение его инструмента.

## Настройка через home

Команда запуска Codex одинакова для разных профилей и режимов сборки. Модель,
провайдер, URL API, инструменты и остальные возможности настраиваются в
`config.toml` выбранного home. Переопределения через `command`, отдельный
Compose-файл и пересборка образа для смены этих настроек не нужны.

Выберите home в игнорируемом `docker/.env`. Например:

```dotenv
CODEX_HOME_PATH=./codex/home/polza
```

Путь задаётся относительно `docker/`. Храните локальные профили внутри
`docker/codex/home/`: этот каталог исключён из Git, форматирования и раздачи Vite.
Для нового профиля подготовьте `config.toml`, собственный `transport-token` и
каталог `website-sessions/` по инструкции первой установки. Не копируйте чужую
историю или авторизацию ChatGPT в профиль API-провайдера.

### Пример Polza

В `config.toml` нового home сохраните ограничения инструментов минимального
профиля. Верхнеуровневые настройки должны находиться перед секциями `[таблиц]`:

```toml
model_provider = "polza"
model = "deepseek/deepseek-v4.1-flash-1214"

model_reasoning_effort = "medium"

[model_providers.polza]
name     = "Polza.ai"
base_url = "https://polza.ai/api/v1/"
env_key  = "CHAT_API_KEY"
wire_api = "responses"
```

Сам ключ задайте в игнорируемом `docker/.env`. Compose передаёт его в контейнер
Codex как `CHAT_API_KEY`; Codex читает значение через `env_key`. Значение ключа
не нужно записывать в `config.toml`, Compose или README. `CHAT_MODEL` и
`CHAT_API_BASE_URL` не управляют Codex: модель и URL он берёт из своего home.

### Пример OpenRouter

```toml
# Верхнеуровневые настройки должны находиться перед секциями [таблиц].
model = "deepseek/deepseek-v4.1-flash-1214"
model_provider = "openrouter"

[model_providers.openrouter]
name = "OpenRouter"
base_url = "https://openrouter.ai/api/v1"
env_key = "CHAT_API_KEY"
wire_api = "responses"
requires_openai_auth = false
supports_websockets = false
```

Compose передаёт `CHAT_API_KEY` в окружение контейнера; Codex читает его через
`env_key`. Для профиля с авторизацией ChatGPT эта переменная не требуется.
Возможности и параметры модели должны поддерживаться выбранным API и
используемой сборкой Codex.

Запуск из корня проекта, без дополнительного Compose-файла:

```sh
docker compose --env-file .env --env-file docker/.env -f docker/compose.yaml -f docker/compose.dev.yaml up -d --no-build --no-deps codex
PORT=3001 npm run dev
```

Compose читает оба файла: при совпадении переменных `docker/.env` имеет приоритет
над корневым `.env`, даже если значение пустое. Переменные окружения shell имеют
приоритет над обоими файлами. Держите ключ в одном выбранном месте.
Приложение запускается на хосте и читает корневой `.env`.

После изменения `config.toml` перезапустите Codex:

```sh
docker compose --env-file .env --env-file docker/.env -f docker/compose.yaml -f docker/compose.dev.yaml restart codex
```

После изменения ключа или `CODEX_HOME_PATH` повторите команду `up` выше:
перезапуск сам по себе не обновляет окружение и mount контейнера. При смене home
обновите пути приложения и перезапустите `npm run dev`. Для проверки другой модели
начните новый диалог: существующие сессии могут сохранять прежние настройки.

## Статус проверки

21 ноября 2026 года проверена полная сборка режима `source` на Linux amd64 с
основным и dev конфигами:

```sh
docker compose --env-file docker/.env -f docker/compose.yaml -f docker/compose.dev.yaml build codex app
VITE_CHAT_AGENT=codex docker compose --env-file docker/.env -f docker/compose.yaml -f docker/compose.dev.yaml up -d --no-build app codex varnish traefik
```

Первая стадия Cargo заняла 19 минут 13 секунд, включая загрузку зависимостей
в пустой кеш. Хотя V8 используется готовый, Cargo всё равно загружает Git-подмодули
его зависимости; первая загрузка заняла существенную часть времени. Во время
финальной оптимизации процесс Rust использовал около 26 ГБ RAM. Это измерение
конкретного запуска, а не гарантированный минимум или верхняя граница.
Итоговый образ занимал 467 362 603 байта (около 446 МиБ).

13 декабря 2026 года проверен режим `npm` на Linux amd64:

- образ `local/codex:npm-0.177.4-r1` собран без Rust и Cargo;
- `codex --version` сообщил `codex-cli 0.177.4`;
- `codex-code-mode-host` присутствует, неразрешённых библиотек не найдено;
- app-server запустился с home `polza` и сообщил WebSocket, `readyz` и `healthz`;
- `codex exec` получил реальный ответ модели `deepseek/deepseek-v4.1-flash-1214`
  через провайдер `polza` и ключ `CHAT_API_KEY`;
- итоговый образ занимает 482,5 МиБ; размер близок к образу `source`, потому что
  npm-бинарник и ресурсы занимают основную часть.

Для режима `source` после разделения Dockerfile на стадии проверена только
неизменённая сборочная логика: полная пересборка не повторялась. Code Mode в
профиле отключён: проверен запуск host-программы, но не выполнение его инструмента.
Production-образ сайта и остальные сервисы стека в эти runtime-проверки не входили.

Ранее, 21 ноября 2026 года, были проверены реальные ответы Gemini через
`/api/codex`, продолжение диалога с сохранением контекста и потоковая выдача SSE.
Использован существующий образ Codex без пересборки; код чата сайта не менялся.
