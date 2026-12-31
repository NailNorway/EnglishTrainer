# EnglishTrainer — Angular-фронтенд

Новый интерфейс тренажёра на **Angular 22** (standalone-компоненты, signals,
zoneless change detection). Старая версия на чистом JS в `../EnglishTrainer.Api/wwwroot`
пока остаётся рабочей и переносится экран за экраном.

## Требования

* Node.js `^22.22.3 || ^24.15.0 || >=26.0.0` (Angular 22). В этом проекте
  используется переносимый Node 24.24.0 из `../.tools/node`.
* Запущенный API: `http://localhost:5201` (см. корневой `README.md` и
  `LOCAL-RUN.md` — на этой машине `scripts\local-start.ps1`).

## Запуск для разработки

```powershell
# из корня репозитория: при необходимости поднять PostgreSQL + API
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\local-start.ps1

# затем во втором окне
cd frontend
npm install          # уже выполнено локально, package-lock.json в репозитории
npm start            # ng serve → http://localhost:4200
```

На этой машине нет системного Node.js, поэтому удобнее скрипт из корня,
который берёт переносимый Node из `.tools\node`:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\frontend.ps1         # ng serve :4200
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\frontend.ps1 -Build  # production-сборка
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\frontend.ps1 -Test   # Vitest, один прогон
```

Dev-сервер использует `proxy.conf.json`: запросы `/api/*` и публичные
Razor-страницы (`/decks*`, `/grammar*`, `/methodology`, `/privacy`, `/contacts`,
`/sitemap.xml`, `/robots.txt`) проксируются на API :5201. Поэтому в браузере
на http://localhost:4200/ работает и новый Angular-интерфейс, и каталог колод
со старой части. Если на этой машине npm не может писать кеш в
`%LOCALAPPDATA%`, задайте локальный кеш:

```powershell
$env:npm_config_cache = "C:\Users\Nail\Desktop\EnglishTrainer\.tools\npm-cache"
```

## Сборка

```powershell
npm run build        # production → dist/frontend (initial ≈ 320 КБ, ≈ 82 КБ gzip)
```

В production Angular собирается стадией `frontend-build` в `Dockerfile` и
раздаётся по адресу **https://englishtrainer.site/app/** (префикс `/app/`,
`--base-href /app/`). Старый интерфейс остаётся основным на `/` и в `wwwroot`.
`node_modules`, `dist`, `.angular` и локальная копия `EnglishTrainer.Api/wwwroot/app`
исключены из `.dockerignore` и из архива `scripts/deploy.ps1`.

## Структура

```
src/app/
  core/          api.service, auth.service, theme.service, telegram.service,
                 favorites.service, speech.service, guards, models, format
  ui/icon.ts     иконка из SVG-спрайта (спрайт — в app.html)
  shell/         боковое меню, шапка, чип пользователя, переключатель темы
  pages/
    home/        главная для гостя
    auth/        вход и регистрация (переключаются на одной форме)
    forgot/      запрос ссылки для сброса пароля
    reset/       установка нового пароля по ссылке
    study/       дашборд «Тренировка»: статистика, активная сессия,
                 первый вход, колоды, создание/удаление своей колоды
    session/     прохождение сессии: выбор/ввод ответа, «Не знаю»,
                 разбор, расписание, озвучка (Web Speech API), итоги
    words/       «Слова»: срезы «В работе» / «Пора повторить» / «Выучено»,
                 фильтры, карточка слова с примерами, «Начать повторение»
    favorites/   избранные слова и тренировка по ним
    placeholder/ временная заглушка для ещё не перенесённых разделов
```

## Что уже перенесено

* Главная, вход/регистрация, восстановление и сброс пароля.
* Оболочка: меню (Тренировка, Избранное, Друзья, Настройки, Профиль), шапка,
  чип пользователя, версия из `/api/version`, переключатель темы
  (`englishtrainer.theme`), Telegram Mini App (цвета сайта, safe-area,
  кнопка «назад», автологин по `initData`).
* Дашборд «Тренировка»: сводка, активная сессия, первый вход, все колоды,
  создание и удаление личной колоды.
* Тренировка: карточки всех типов (выбор, ввод, озвучка через Web Speech API),
  клавиатура `1–9` / `Enter`, «Не знаю», разбор с примерами, «Прервать» (DELETE
  сессии), итоги; тренировка по избранному и повторение просроченных.
* «Слова»: три среза, поиск/часть речи/уровень/сортировка, диалог слова с
  примерами, «Начать повторение».
* «Избранное»: список, снятие отметки, тренировка по избранному.

## Что ещё не перенесено (следующие шаги)

* Друзья, Настройки, Профиль (аватар, смена ника/пароля, Telegram),
  Удержание (графики), Что нового, профиль игрока — сейчас заглушки.
* Управление словами колоды (добавление/удаление/импорт/экспорт слов,
  резервная копия личных колод), карточка ближайшего достижения на дашборде.
* Онлайн-голоса и выбор голоса из `speech.js` (пока только системный синтез).
* Экран привязки Telegram для непривязанного аккаунта.
* Публичные страницы (`/decks`, `/grammar`, …) остаются серверными (Razor) —
  это осознанно: они уже индексируются и отдают готовый HTML.

Стили пока общие со старой версией: `src/styles.css` — копия
`EnglishTrainer.Api/wwwroot/styles.css` (плюс небольшой блок хостов Angular).
При правках дизайна меняйте оба файла, пока старый интерфейс не будет выключен.
