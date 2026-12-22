# Медиа и файлы

## Каталоги данных

- `shared/` — публичные статические файлы (в Git только `.gitkeep`). В разработке их раздаёт плагин `serveShared` из `vite.config.ts`, в производстве — `express.static(shared, { dotfiles: "deny", index: false })`. Не размещайте здесь исходники: клиентский код — рядом с компонентом в `app/`, серверный — рядом с сущностью в `server/`.
- `uploads/` — загруженные пользователями файлы; раздаются по `/uploads` с `X-Content-Type-Options: nosniff` и `Content-Disposition: attachment` (`server/schema/types/media.ts`), отсутствующий файл даёт 404.
- `storage/` — служебные данные (например `storage/client-certificate/authorized-keys.pem`); в Git не попадает и закрыт в Vite.
- `server/database/data/` — файлы SQLite.

## Изменение размера изображений

- `server/middleware/imageResizer` (sharp) обслуживает `/images/resized/` и `/assets/images/`: ищет исходник в `uploads` (в том числе `uploads/images`), поддерживает преобразования путей `assets/images/...` и `assets/...`, отклоняет выход за пределы каталога и нулевые байты.
- Для прозрачных изображений поддерживается подложка заданного цвета (`parseBackgroundColor`, `flattenAlphaToBackground`).

## Загрузка и просмотр файлов

- Клиент: `app/Custom/components/FileUploader` (включая `Generator`), `FileView`, `Image`, `ImagePopup`, `Gallery`.
- Сервер: `server/schema/types/files.ts` (`uploadRoot`), схема `File`, загрузка через `graphql-upload-minimal`.
- Модель `public/models/selfie-segmenter-landscape.tflite` используется в звонках (`@mediapipe/tasks-vision`).

## Замечание

`scripts/optimize-images.mjs` до сих пор ищет PNG в `app/pages` — каталога больше нет. Скрипт не актуален, пока не обновлён под текущую структуру страниц.
