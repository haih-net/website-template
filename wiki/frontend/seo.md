# Метаданные страниц

- Общие функции — `createSeoMeta` и `unavailableSeoMeta` из `app/components/seo/SeoHeaders`; компонент `SeoHeaders` рендерит теги в `app/root.tsx`.
- Тип `SeoHandle` описывает SEO-данные маршрута (`title`, `description`, `path`, `image`, `noindex`); маршрут экспортирует `handle` и `meta`.
- Изображения для SEO (источник, alt, ширина, высота) выбирает маршрут или страница и передаёт параметрами. Общая реализация SEO не выбирает и не импортирует изображения страниц; если изображение не передано, теги изображений не добавляются.
- При ошибке загрузки данных маршрута используется `unavailableSeoMeta()`.
- Структурированные данные — `app/components/seo/JsonLd`, общие данные сайта — `app/components/seo/site.ts`.
- Дополнительное описание — [app/components/seo/README.md](../../app/components/seo/README.md).
- Проверки: `tests/unit/seo.test.ts`, `tests/integration/seo.test.mjs`.
