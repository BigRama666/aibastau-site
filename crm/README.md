# CRM AiBastau: исходники

Здесь лежит всё, из чего собрана CRM на [aibastau.kz/app](https://aibastau.kz/app): код панели и страницы клиента, база Supabase (миграции), серверные функции и проверки.

## Что где

| Папка, файл | Что это |
|---|---|
| `src/app.js` | Панель бизнеса, кабинет AiBastau, страница клиента (общая часть и демо-режим) |
| `src/prod.js` | Боевая часть: вход, работа с Supabase, онлайн-запись, Telegram. При сборке вставляется в `app.js` на место `/*PROD*/` |
| `src/core.js` | Ниши, модули, тарифы, демо-данные |
| `src/style.css` | Стили |
| `vendor/` | Сторонние библиотеки без изменений: supabase-js 2.120.0 (из npm, `dist/umd/supabase.js`) и генератор QR-кодов |
| `build-prod.sh` | Боевая сборка в один файл `app/index.html` |
| `build-demo.sh` | Демо без сервера (данные в памяти браузера) в `crm/dist/demo.html` |
| `prod.env` | Адрес Supabase и публичный ключ anon (он и так виден на сайте; данные защищают правила базы) |
| `supabase/migrations/` | Миграции базы по порядку. Имена совпадают с историей миграций в Supabase |
| `supabase/functions/` | Серверные функции: `users` (входы сотрудников), `tg` (Telegram-бот), `ai` (ИИ-помощник) |
| `supabase/tests/` | Проверки доступа и безопасности и их эталонные результаты |
| `supabase/local/` | Окружение для проверки миграций на обычном PostgreSQL 16 |

Статичные файлы приложения (иконки, `manifest.webmanifest`, `sw.js`, `offer.html`, `consent.html`) лежат прямо в `app/`.

## Как собрать

```sh
sh crm/build-prod.sh        # пересобирает app/index.html
```

Автопроверка в GitHub (вкладка Actions) на каждое изменение заново собирает файл и сверяет с `app/index.html`. Если кто-то поправит `app/index.html` руками, проверка покажет ошибку: на сайте всегда то, что лежит в исходниках.

## Как проверить базу

Нужен PostgreSQL 16. Заглушки расширений Supabase (`pg_net`, `http`) кладутся в каталог расширений:

```sh
sudo cp crm/supabase/local/stubs/* /usr/share/postgresql/16/extension/
PGHOST=/tmp/pg PGPORT=54329 PGUSER=postgres bash crm/supabase/local/run-tests.sh
```

Скрипт создаёт чистую базу, накатывает все миграции и запускает `supabase/tests/test_*.sql`. Каждый тест откатывает свои данные. Результат сверяется с эталоном в `supabase/tests/expected/`.

## Как выпускать изменения

1. Изменения идут через ветку и запрос на слияние, автопроверки должны быть зелёными.
2. Новая миграция применяется к рабочей базе Supabase только после согласия Рамазана и только та, что прошла проверки на копии.
3. Функции обновляются в Supabase из `supabase/functions/<имя>/`. Секреты (`SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, `ANTHROPIC_API_KEY`) хранятся только в настройках функций Supabase, в репозиторий их не кладём.
4. После слияния в `main` GitHub Pages сам выкладывает `app/index.html`.
