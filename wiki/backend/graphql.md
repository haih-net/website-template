# GraphQL API

- Эндпоинт: `/api` (Apollo Server 5 + `@as-integrations/express5`), CORS включён, загрузка файлов через `graphql-upload-minimal` (до 50 МБ, до 10 файлов).
- Схема собирается Pothos (`@pothos/core`, `scope-auth`, `simple-objects`): `server/schema/builder.ts` и типы в `server/schema/types/*`.
- Контекст запроса создаёт `createContext(req)` (`server/context.ts`); GraphQL-ответы всегда отдаются с `Cache-Control: no-store`.
- Права описываются областями (`AuthScopes` в `server/schema/permissions/index.ts`): `sudo`, `active`, `dialogueAccess`. Правила — в `server/schema/permissions/rules/`.
- Клиентские операции лежат в `app/gql/src/*.graphql`; типы генерируются в `app/gql/generated` командой `npm run generate:types` (GraphQL Codegen, пресет near-operation-file, типизированные документы).
- GraphiQL доступен на `/graphiql`; его бандлы (включая воркеры Monaco) собираются esbuild лениво при первом обращении, чтобы не тратить память и время старта.
- Разработка использует introspection; в production `includeStacktraceInErrorResponses` выключен.
- Ошибки передаются по [контракту](errors.md); метрики ошибок — в [observability.md](observability.md).
- Проверки: `tests/integration/graphql.test.ts`, тесты рядом со схемой (`server/schema/tests/*`, `server/schema/types/**/*.test.ts`).
