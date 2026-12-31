# Выпуск 2.0.1: сокращения без апострофа

**Дата:** 31 декабря 2026 г.
**Версия:** 2.0.1.

Микро-выпуск: исправлено сравнение ответов с сокращениями. Ответ без
апострофа — `im lost` вместо `i'm lost`, `ive` вместо `i've`, `dont` вместо
`don't` — теперь засчитывается как верный. API, схема базы и словарь не менялись.

## Причина

`AnswerNormalizer.Normalize` убирает апостроф, но перед сравнением сокращения
раскрываются в полные формы: `i'm` → `i am`, `i've` → `i have`. В словаре
сокращений варианты без апострофа были только у отрицаний (`dont`, `doesnt`,
`cant`, …). Поэтому `im lost` не совпадало с `i'm lost`: первый оставался
`im lost`, второе превращалось в `i am lost`.

## Что изменено

* `EnglishTrainer.Application/Text/AnswerNormalizer.cs`:
  * добавлены однозначные варианты без апострофа: `im` → `i am`, `ive` →
    `i have`, `youre`, `youve`, `youll`, `weve`, `theyre`, `theyve`, `theyll`,
    `hes`, `shes`, `thats`, `theres`, `whats`, `whos`, `wheres`, `hows`;
  * для любого эталона с апострофом добавляется сравнение с исходной записью
    сокращения без раскрытия: `i'll send the link` совпадает с
    `ill send the link`, `let's sync` — с `lets sync`, `we're going home` — с
    `were going home`, `i'd love to` — с `id love to`, `how's it going` — с
    `hows it going`;
  * правило асимметрично: пропуск апострофа прощается только в ответе на
    сокращение. Обычные слова не начинают означать сокращения: `were` не
    раскрывается в `we are`, `well` — в `we will`, `ill` — в `i will`,
    `lets` — в `let us`;
  * `it's` сознательно исключено из правила: без апострофа это притяжательное
    `its` — другое слово. Различие `its` / `it's` сохранено.
* `tests/EnglishTrainer.UnitTests/Application/AnswerNormalizerTests.cs`:
  добавлено 31 тестовое ожидание — сокращения без апострофа (включая
  типографский апостроф `i’m`), полные формы, отсутствие ложных зачётов и
  признак точного совпадения (без пометки «опечатка»).
* `Directory.Build.props`, `frontend/package.json`, `frontend/package-lock.json`:
  версия — **2.0.1**.
* `frontend/src/app/pages/updates/releases.ts`: добавлена верхняя запись 2.0.1.

## Проверки

* Модульные тесты .NET: 325 / 325.
* Интеграционные тесты на PostgreSQL: 69 / 69.
* Angular production-сборка: успешно; Vitest: 4 / 4.
* Ответы через API: сессия по колоде с фразой `i'm lost` принимает `im lost`
  как верный ответ и ставит оценку «хорошо».
