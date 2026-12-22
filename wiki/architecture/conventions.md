# Соглашения по коду

- Именованные экспорты вместо `export default`. **Исключение:** файлы маршрутов `app/routes/*.tsx` обязаны экспортировать компонент по умолчанию — это требование React Router.
- Не используй агрегирующие реэкспорты в `index.ts`/`index.tsx`: каждый модуль экспортирует собственные объявления напрямую.
- React-компоненты объявляются через `React.FC` с типизированными свойствами (в унаследованном коде `app/Custom` встречаются функциональные объявления — новый код пишется по правилу).
- Обеспечивай максимальное покрытие типами: явно типизируй экспортируемые константы, параметры, возвращаемые значения и структуры данных; избегай `any` и нетипизированных объектных литералов.
- Ошибки — через `throw new Error(message)` с понятным сообщением; сообщение сохраняется при передаче через HTTP, потоки и GraphQL. См. [backend/errors.md](../backend/errors.md).
- ESLint (`eslint.config.cjs`): `@typescript-eslint/no-non-null-assertion`, `no-empty-function`, `no-deprecated`, `unused-imports`, `react-hooks/rules-of-hooks`, `react-hooks/exhaustive-deps`, `react/jsx-no-bind`, `react/no-array-index-key`, `curly`, `eqeqeq`, `no-fallthrough`, `padding-line-between-statements` (пустая строка после многострочных объявлений), `no-console` (разрешены только `warn` и `error`).
- Форматирование — Prettier (`npm run format`, `npm run format:check`).
- Конфигурационные файлы тестов — CommonJS-экспорты, общая фабрика `vitest.shared.mjs` — именованный ESM-экспорт.
- Проверки: `npm run types` (генерация типов маршрутов + `tsc --noEmit`), `npm run lint`, `npm test`.
- Сообщения коммитов — на английском; остальной текст — на русском.
