# Выпуск 2.0.0: Angular вместо старого интерфейса

**Дата:** 31 декабря 2026 г.
**Версия:** 2.0.0.

Мажорный выпуск: интерфейс тренажёра полностью переехал на Angular 22 и
открывается с корня сайта. Старый интерфейс на чистом JavaScript удалён.
Публичные SEO-страницы (каталог слов, грамматика, методика, документы)
остались серверными Razor Pages.

## Что изменилось

### Один адрес вместо беты `/app/`

* Angular-приложение собирается с `<base href="/">` и раздаётся с корня:
  `https://englishtrainer.site/`.
* `Dockerfile`: стадия `frontend-build` собирает Angular без `--base-href /app/`
  и копирует `dist/frontend/browser` прямо в `./wwwroot` образа API.
* `SpaEndpoints.cs` теперь отдаёт Angular-оболочку по явному списку маршрутов
  приложения (`/study`, `/friends`, `/settings`, `/profile`, `/progress`,
  `/words`, `/updates`, `/telegram`, `/user/{username}` и др.). Публичные
  Razor-маршруты (`/decks`, `/grammar`, …) не затрагиваются.
* Старые адреса беты `/app` и `/app/{**path}` отвечают `301` на те же страницы
  с корня, включая строку запроса. Старые закладки с хешем (`/#/friends`)
  переписываются Angular-приложением в обычные пути при старте.

### Старый интерфейс удалён

Удалены из репозитория:

* `EnglishTrainer.Api/wwwroot/index.html` — прежняя оболочка;
* `EnglishTrainer.Api/wwwroot/styles.css` — стили прежнего интерфейса;
* `EnglishTrainer.Api/wwwroot/js/api.js`, `app.js`, `session.js`, `state.js`,
  `telegram.js`, `theme.js`, `ui.js` и `js/pages/*.js`;
* `scripts/js-smoke.mjs` и `scripts/check-js-calls.mjs` — проверки старого JS.

В `wwwroot` остались только `public.css`, `favicon.svg` и
`js/{grammar-page,speech}.js` — они нужны публичным Razor-страницам грамматики
для озвучки примеров. `scripts/deploy.ps1` перед распаковкой архива на сервере
теперь явно удаляет старые `wwwroot/js`, `index.html` и `styles.css`: иначе
распаковка поверх прежней копии оставила бы их в образе.

### Сборка и проверки

* `.github/workflows/ci.yml`: шаг `js-smoke` убран; после Angular-сборки и
  Vitest собранный фронтенд копируется в `EnglishTrainer.Api/wwwroot` — так
  сквозные проверки API работают с настоящей оболочкой. Проверки старого JS
  из CI исключены.
* `scripts/smoke-test.ps1`: проверка `/updates` теперь подтверждает, что
  отдаётся Angular-оболочка (`<app-root>`, `<base href="/">`), а старый
  `/js/pages/updates.js` отвечает `404`.
* `scripts/security-smoke.mjs`: убрана проверка экранирования из удалённого
  `ui.js`; осталось 26 проверок API.
* `frontend/src/index.html`: возвращены canonical и Open Graph метатеги
  главной страницы (`https://englishtrainer.site/`).
* `Directory.Build.props`: версия приложения — **2.0.0**.
* `frontend/src/app/pages/updates/releases.ts`: добавлена верхняя запись 2.0.0.

## Проверки

* Сборка решения Release: 0 ошибок, 0 предупреждений.
* Модульные тесты .NET: 294 / 294.
* Интеграционные тесты на PostgreSQL: 69 / 69.
* Angular production-сборка: успешно; Vitest: 4 / 4.
* `scripts/dictionary-quality.mjs`: ошибок нет.
* `scripts/smoke-test.ps1` на опубликованном API с Angular в `wwwroot`:
  230 / 230 (включая версию 2.0.0, оболочку `/updates` и `404` на старый JS).
* `scripts/seo-smoke.mjs`: 20 / 20 (canonical главной на месте).
* `scripts/security-smoke.mjs`: 26 / 26.
* Браузерные E2E против dev-сервера: базовый 14 / 14, полный 32 / 32
  (добавлена проверка старой закладки `/#/updates` → `/updates`).
* Прод-подобный API: `/` и все маршруты приложения отдают Angular, старые
  `/js/app.js`, `/js/pages/updates.js`, `/styles.css` — `404`; Razor-страницы
  `/decks`, `/grammar`, `/privacy`, `sitemap.xml`, `robots.txt`, `seo.js` — `200`.
