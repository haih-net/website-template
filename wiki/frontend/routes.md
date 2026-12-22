# Маршруты и страницы

Маршруты подключаются файловой маршрутизацией `flatRoutes()`; файлы лежат в `app/routes/`. Компоненты страниц — в `app/Custom/pages/<Page>/`.

| Маршрут                                                    | Файл                                    | Страница                   | Примечания                                                                  |
| ---------------------------------------------------------- | --------------------------------------- | -------------------------- | --------------------------------------------------------------------------- |
| `/`                                                        | `_index.tsx`                            | `MainPage`                 | Предрендерится при сборке; сейчас заглушка                                  |
| `/docs`                                                    | `docs._index.tsx`                       | `Documentation`            | Предрендерится; `noindex`; пункт меню только для `sudo`                     |
| `/docs/video-calls`                                        | `docs.video-calls.tsx`                  | `Documentation/VideoCalls` | Предрендерится; `noindex`                                                   |
| `/concepts`                                                | `concepts.tsx`                          | `Concepts`                 | Список базы знаний; загрузчик `createListLoader`                            |
| `/concepts/:id`, прочие пути                               | `$.tsx`                                 | `Concepts/Concept`         | Универсальный маршрут: ищет концепт по URI, при отсутствии — 404            |
| `/calls`, `/calls/:roomId`, `/calls/devices`               | `calls.*.tsx`                           | `Calls/*`                  | `noindex`; видеозвонки (WebSocket-сигналинг)                                |
| `/ai`                                                      | `ai.tsx`                                | `Ai`                       | Чат; остальные страницы показывают плавающий виджет                         |
| `/users`, `/users/:userId`                                 | `users._index.tsx`, `users.$userId.tsx` | `Users/*`                  | Загрузчики React Router; список с пагинацией, `noindex`                     |
| `/panel/profile`                                           | `panel.profile.tsx`                     | `Users/Profile`            | Профиль, `noindex`                                                          |
| `/signin`, `/signup`                                       | `signin.tsx`, `signup.tsx`              | `SignIn`, `SignUp`         | `noindex, nofollow`                                                         |
| `/confirm-contact`                                         | `confirm-contact.tsx`                   | `ConfirmContact`           | Подтверждение email, `noindex, nofollow`                                    |
| `/admin-panel`, `admin-panel.chat.*`, `admin-panel.errors` | `admin-panel.*.tsx`                     | `Admin/*`                  | Администрирование диалогов, сообщений и ошибок страниц, `noindex, nofollow` |

При перемещении или удалении маршрута согласованно обновляйте импорты, список `prerender` в `react-router.config.ts`, sitemap, `public/robots.txt` и тесты.
