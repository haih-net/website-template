# Компоненты и структура приложения

## Слои

- `app/Custom/` — прикладная часть: `Layout`, `theme` (`global.ts`, `index.ts`), `components`, `pages`, `helpers`, `hooks`, `interfaces.ts`.
- `app/components/` — общая инфраструктура проекта: `seo`, `Statistics`, `InteractionProbe`, унаследованный `Layout` (не используется).
- `app/routes/` — тонкие модули маршрутов (см. [routes.md](routes.md)).
- `app/request/` — контекст HTTP-запроса, Apollo для загрузчиков, корневой загрузчик.
- `app/gql/` — операции (`src/*.graphql`), сгенерированный код (`generated`), клиент Apollo (`apolloClient`), CLI кодогенерации (`cli`).

Границы и запреты импорта — в [architecture/boundaries.md](../architecture/boundaries.md).

## Оболочка

- `app/root.tsx` задаёт HTML-документ (`HtmlStyled`, `lang="ru"`), шрифты Nunito через `@fontsource` (`?url` + `links`), `SeoHeaders`, `ScrollRestoration`, `Scripts`, middleware запроса (`requestMiddleware`) и корневой загрузчик (`loadRoot`).
- `App` (`app/Custom/components/pages/_App`) подключает `ApolloProvider` с гидратацией `initialApolloState`, `AppContextProvider` (текущий пользователь, состояние загрузки, открытие формы обратной связи) и `SnackbarProvider`.
- Пользователь запрашивается `useMeQuery` на клиенте (`ssr: false`); наличие пользователя в кеше важнее флага загрузки, поэтому интерфейс не размонтируется при фоновом рефетче.
- Провайдер чата (`ChatProvider`) сохраняет диалог при навигации, см. [backend/chat.md](../backend/chat.md).

## Компоненты приложения (`app/Custom/components`)

`Auth` (форма входа, регистрация, MetaMask, Telegram, выход), `Calls` (комнаты, устройства, медиа, приглашения), `Chat` (виджет и страница, документируется в `Chat/README.md`), `Feedback`, `FileUploader`, `FileView`, `Gallery`, `Image`, `ImagePopup`, `Markdown` (react-markdown, remark/rehype, KaTeX, Prism, Mermaid), `controls` (TextField, Textarea, Select, Autocomplete, ListBox, Popover), `Modal`, `Pagination`, `Snackbar`, `UserAvatar`, `EmailConfirmationNotice`, `FormattedDate`, `Link`, `Separator`, `Form`, `ConceptItem`, `CatalogIcons`, `Button`.

## Storybook

`.storybook/` (декораторы `withApollo`, `withChatContext`, моки `chat.ts`) и тесты `tests/storybook/*.spec.ts`. Запуск: `npm run storybook` (порт 6006), сборка — `npm run storybook:build`. При `STORYBOOK=true` плагин React Router в `vite.config.ts` отключается.
