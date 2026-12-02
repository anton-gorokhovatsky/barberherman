# Локали сайта Германа

Русская версия остаётся по прежним адресам `/`, `/privacy.html` и `/404.html`.
Английские страницы: `/en/`, `/en/privacy.html`, `/en/404.html`.
Язык выбирается обычной ссылкой EN/RU: сохраняются документ, query-параметры
и hash открытого раздела или подборки. Автоматического перенаправления по языку
браузера нет. Внешние сайты записи, карт, музыкальных сервисов и изданий
сохраняют свои адреса и собственный интерфейс.

## Следующая правка

1. Менять общую структуру и русский текст в корневых HTML.
2. Для нового или изменённого текста добавить авторский перевод в
   `assets/locales/en.mjs`. Ключ — русский текст без мягких дефисов;
   пробельные символы нормализуются общим `normalizeMessage()`.
3. Динамические сообщения в `script.js` пропускать через `t()` из
   `assets/locale.mjs`. Технические идентификаторы аналитики не переводить.
4. Запустить `pnpm build:locales` и включить полученные `en/*.html` в тот же
   коммит. Это готовые статические страницы: основные тексты доступны без JS.
5. Проверить `pnpm test`. Сборка отклоняет неизвестный русский текст HTML,
   а статическая проверка — устаревшие EN-страницы и отсутствующие переводы
   текущих вызовов `t()`. Новая runtime-строка без `t()` требует ревью;
   проверка не заменяет просмотр результата и оценку языка в контексте.

`pnpm bump:cache <version>` обновляет версии CSS, основного модуля, локали,
словаря и навигации, затем пересобирает английские страницы. Не редактировать
`en/*.html` отдельно: следующий запуск генератора перезапишет их.

Для SEO предусмотрены отдельные canonical, взаимные hreflang, английские
метаданные/JSON-LD и пары языковых адресов в sitemap. Страницы 404 сохраняют
`noindex`; неизвестный адрес внутри `/en/` получает переведённый корневой
404-документ и путь возврата в английскую версию.

## Английское превью ссылок

`assets/social-share-en.jpg` — английская версия исходного
`assets/social-share.jpg` в том же оформлении, 1200×630. Русский оригинал
сохранён. Использован встроенный imagegen в режиме text-localization;
результат экспортирован в JPEG для сайта. Это локализованная графика,
а не новая документальная фотография.

Финальный промпт:

> Use case: text-localization. Asset: English social-sharing preview for a men's barber website.
> Image 1 is the edit target. Replace ONLY the Russian typography at the lower left. Preserve the existing real photograph pixel-faithfully: same man, same face, hands, client, shirt, barber shop, lighting, texture and crop. Preserve the original HERMAN razor &CO logo at top left, thin inset rectangular border and BARBERHERMAN.RU at lower right. Preserve the 1200:630 landscape aspect and the whole existing layout, white bold sans-serif letter shapes and two-line name hierarchy.
> Exact replacement text: first large line "HERMAN"; second large line "VINOKUROV"; small bold uppercase role below "MEN’S STYLIST · BARBER · GROOMING EXPERT". Keep all text sharp, properly spaced and aligned to the original left text axis. The English name replaces the two Russian name lines at the same size and location. The longer role may use a slightly smaller font to fit. No new elements, slogans, textures, restyling, extra shadows or changes to the photograph. This is a faithful translation of an existing asset, not a new artwork.

Область локализации — принятая основная версия сайта. Неопубликованные
эксперименты `experiments/` не входят в этот выпуск.
