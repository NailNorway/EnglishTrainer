/*
 * Страница тренировки: колоды, словарь колоды и прохождение сессии.
 */

import { api } from '../api.js';
import { isFavorite, toggleFavorite, refreshFavorites } from '../state.js';
import {
    esc, icon, plural, toast, emptyState, starButton, achievementGoal
} from '../ui.js';
import { canSpeak, speak } from '../speech.js';
import { runSession, stopSession } from '../session.js';
import { confirmAction, isTelegram, openExternal } from '../telegram.js';

let pendingImportNotice = null;

export async function render(container, context) {
    await showDecks(container, context);
}

/* ── Колоды ─────────────────────────────────────────────────────────────── */

async function showDecks(container, context) {
    stopSession();

    container.innerHTML = '<p class="hint">Загрузка…</p>';

    try {
        const [decks, summary, active, achievements] = await Promise.all([
            api('/api/decks'),
            api('/api/stats/summary'),
            // Активная сессия запрашивается отдельным эндпоинтом: обычный
            // GET /api/study/session создал бы новую и израсходовал дневной лимит
            // новых слов, даже если пользователь просто открыл страницу.
            api('/api/study/session/active'),
            // Достижения читаются здесь же: чтение проверяет пороги и выдаёт
            // заработанное, поэтому награда за законченную сессию появляется
            // сразу после возврата на эту страницу.
            api('/api/achievements')
        ]);
        const hasActivity = summary.cardsInProgress > 0
            || summary.learnedCards > 0
            || summary.reviewedToday > 0
            || summary.currentStreak > 0;
        const isFirstRun = !hasActivity && !(active && active.currentCard);
        const firstDeck = decks.find((deck) => deck.slug === 'starter-words')
            ?? decks.find((deck) => !deck.isOwned);

        container.innerHTML = `
            ${active && active.currentCard ? `
                <div class="card" style="margin-bottom: 20px; display: flex; align-items: center; gap: 16px; flex-wrap: wrap">
                    <div style="flex: 1; min-width: 200px">
                        <b>Незавершённая сессия</b>
                        <p class="hint" style="margin-top: 4px">
                            ${plural(active.totalItems, ['карточка', 'карточки', 'карточек'])}
                            в очереди · начата ${esc(active.localDate)}
                        </p>
                    </div>
                    <button type="button" class="btn btn--primary" id="resume">
                        ${icon('play', 'icon--sm')} Продолжить
                    </button>
                </div>` : ''}

            ${isFirstRun && firstDeck ? firstRunCard(firstDeck) : ''}

            ${isFirstRun && firstDeck ? '' : `
                ${grammarCta()}

                <div class="stat-grid">
                    ${statTile(summary.learnedCards, 'выучено', 'accent', '/words/learned')}
                    ${statTile(summary.cardsInProgress, 'в работе', '', '/words/in-progress')}
                    ${statTile(summary.dueNow, 'пора повторить', '', '/words/due')}
                    ${statTile(reviewedTodayLabel(summary), 'ответов сегодня')}
                    ${statTile(`${summary.accuracyLast30Days}%`, 'удержание', '', '/progress')}
                    ${statTile(`🔥 ${summary.currentStreak}`, 'серия дней', 'flame')}
                </div>

                ${achievementGoal(achievements)}
            `}

            <div class="section-title" id="decks-title">
                ${icon('book', 'icon--sm')} Колоды
                <span class="badge">${decks.length}</span>
            </div>

            <div class="deck-grid">
                ${decks.map(deckCard).join('')}
            </div>

            ${newDeckForm()}
            ${deckBackupBlock(decks.filter((deck) => deck.isOwned).length)}`;

        if (active && active.currentCard) {
            container.querySelector('#resume').addEventListener('click', () => {
                runSession(container, active, (reason, stats) => afterSession(container, context, reason, stats));
            });
        }

        // Внутри Telegram переход на публичную страницу лучше открыть во внешнем
        // браузере: там остаётся кнопка «назад» и не теряется сессия мини-аппа.
        container.querySelector('#grammar-link')?.addEventListener('click', (event) => {
            if (isTelegram()) {
                event.preventDefault();
                openExternal(`${location.origin}/grammar`);
            }
        });

        container.querySelectorAll('[data-start]').forEach((button) => {
            button.addEventListener('click', () => startSession(container, context, Number(button.dataset.start)));
        });

        container.querySelectorAll('[data-words]').forEach((button) => {
            button.addEventListener('click', () => showDeckWords(container, context, button.dataset.words));
        });

        container.querySelectorAll('[data-delete-deck]').forEach((button) => {
            const deck = decks.find((item) => item.slug === button.dataset.deleteDeck);
            button.addEventListener('click', () => deleteDeck(
                container, context, button.dataset.deleteDeck, deck?.title ?? '', button));
        });

        container.querySelector('#new-deck-form').addEventListener('submit', (event) => createDeck(event, container, context));
        bindDeckBackup(container, context, decks);

        if (isFirstRun && firstDeck) {
            container.querySelector('#first-start')?.addEventListener('click', () => {
                startSession(container, context, firstDeck.id);
            });
            container.querySelector('#first-choose')?.addEventListener('click', () => {
                container.querySelector('#decks-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        }
    } catch (error) {
        container.innerHTML = emptyState({
            iconName: 'bulb',
            title: 'Не удалось загрузить колоды',
            text: error.message,
            action: '<button type="button" class="btn btn--primary" id="retry">Повторить</button>'
        });

        container.querySelector('#retry').addEventListener('click', () => showDecks(container, context));
    }
}

/** Первый вход: один понятный следующий шаг вместо пустой статистики. */
function firstRunCard(deck) {
    return `
        <section class="first-run" aria-labelledby="first-run-title">
            <p class="eyebrow">Первый вход</p>
            <h2 id="first-run-title">Начните с одной короткой тренировки</h2>
            <p class="first-run__lead">
                Настраивать ничего не нужно. Мы уже подобрали тему
                «${esc(deck.title)}» — это короткий способ попробовать тренажёр.
            </p>
            <ol class="first-run__steps">
                <li><b>Нажмите «Начать первые слова».</b><span>Появится карточка с заданием.</span></li>
                <li><b>Ответьте, как получается.</b><span>Ошибки не наказываются: слово вернётся в этой или следующих тренировках.</span></li>
                <li><b>Посмотрите итог.</b><span>В конце увидите, сколько ответов было и что ждёт вас дальше.</span></li>
            </ol>
            <div class="first-run__actions">
                <button type="button" class="btn btn--primary" id="first-start">
                    ${icon('play', 'icon--sm')} Начать первые слова
                </button>
                <button type="button" class="btn btn--ghost" id="first-choose">Выбрать другую колоду</button>
            </div>
            <p class="hint">Это займёт около двух минут. Прервать можно в любой момент — прогресс уже сделанных ответов сохранится.</p>
        </section>`;
}

/* ── Свои колоды ────────────────────────────────────────────────────────── */

async function createDeck(event, container, context) {
    event.preventDefault();

    const submit = container.querySelector('#deck-submit');

    if (submit.disabled) {
        return;
    }

    const title = container.querySelector('#deck-title').value.trim();
    const description = container.querySelector('#deck-description').value.trim();

    setNotice(container, 'new-deck-alert', '');

    if (!title) {
        setNotice(container, 'new-deck-alert', 'У колоды должно быть название.');
        return;
    }

    setBusy(submit, true, 'Создаём…');

    try {
        await api('/api/decks', { method: 'POST', body: { title, description } });
        toast('Колода создана — добавьте в неё слова', 'ok');

        // Страница перерисовывается целиком: новая колода появляется в списке,
        // и её же нужно открыть, чтобы наполнить словами. Отдельного перехода
        // нет намеренно — пустая колода в списке сама подсказывает следующий шаг.
        await showDecks(container, context);
    } catch (error) {
        setNotice(container, 'new-deck-alert', error.message);
        setBusy(submit, false, 'Создать');
    }
}

async function deleteDeck(container, context, slug, title, button) {
    const confirmed = await confirmAction(
        'Колода и её список слов будут удалены без возможности отменить это здесь. '
        + 'Сами слова останутся в общем словаре, а прогресс изучения сохранится.',
        {
            title: title ? `Удалить колоду «${title}»?` : 'Удалить личную колоду?',
            confirmLabel: 'Удалить колоду',
            cancelLabel: 'Оставить колоду',
            danger: true
        });

    if (!confirmed) {
        return;
    }

    button.disabled = true;
    button.setAttribute('aria-busy', 'true');

    try {
        await api(`/api/decks/${encodeURIComponent(slug)}`, { method: 'DELETE' });
        toast('Колода удалена', 'ok');

        await showDecks(container, context);
    } catch (error) {
        button.disabled = false;
        button.removeAttribute('aria-busy');
        toast(error.message, 'error');
    }
}

function statTile(value, label, modifier = '', href = '') {
    const inner = `<b>${esc(value)}</b><span>${esc(label)}</span>`;
    const className = `stat ${modifier ? `stat--${modifier}` : ''}${href ? ' stat--link' : ''}`;

    return href
        ? `<a class="${className}" href="${href}">${inner}</a>`
        : `<div class="${className}">${inner}</div>`;
}

/** «2 из 10» до цели, «20 · цель 10» после — чтобы перевыполнение не читалось как ошибка. */
function reviewedTodayLabel(summary) {
    if (!summary.dailyGoal || summary.dailyGoal <= 0) {
        return String(summary.reviewedToday);
    }

    return summary.reviewedToday >= summary.dailyGoal
        ? `${summary.reviewedToday} · цель ${summary.dailyGoal}`
        : `${summary.reviewedToday} из ${summary.dailyGoal}`;
}

/**
 * Вход в грамматику с главного экрана тренировки.
 *
 * Отдельная ссылка на публичную страницу: она открыта и без входа, а в
 * приложении её не прячем за меню, потому что это следующий шаг после колод.
 */
function grammarCta() {
    return `
        <a class="grammar-cta" id="grammar-link" href="/grammar">
            <span class="grammar-cta__icon">${icon('bulb')}</span>
            <span class="grammar-cta__body">
                <b>Грамматика без лишней теории</b>
                <span>To be, Present Simple, Past Simple, отрицания и вопросы — коротко и с примерами.</span>
            </span>
            <span class="grammar-cta__arrow">Открыть →</span>
        </a>`;
}

function deckCard(deck) {
    const percent = deck.totalWords ? Math.round(deck.startedWords * 100 / deck.totalWords) : 0;

    return `
        <article class="deck">
            <div class="deck__head">
                <div class="deck__title">${esc(deck.title)}</div>
                ${deck.isOwned ? '<span class="badge badge--brand">своя</span>' : ''}
            </div>
            <p class="deck__desc">${esc(deck.description ?? '')}</p>
            <div class="progress ${percent === 100 ? 'progress--ok' : ''}"><span style="width:${percent}%"></span></div>
            <div class="deck__meta">
                <span>начато ${deck.startedWords} из ${deck.totalWords}</span>
                <span>выучено ${deck.learnedWords}</span>
            </div>
            <div class="deck__foot">
                <button type="button" class="btn btn--primary btn--sm" data-start="${deck.id}">
                    ${icon('play', 'icon--sm')} Тренироваться
                </button>
                <button type="button" class="btn btn--ghost btn--sm" data-words="${esc(deck.slug)}">
                    ${icon('book', 'icon--sm')} Слова
                </button>
                ${deck.isOwned ? `
                    <button type="button" class="btn btn--ghost btn--sm" data-delete-deck="${esc(deck.slug)}"
                            title="Удалить колоду" aria-label="Удалить личную колоду «${esc(deck.title)}»">
                        ${icon('close', 'icon--sm')}
                    </button>` : ''}
            </div>
        </article>`;
}

/**
 * Форма создания своей колоды.
 *
 * Свёрнута в <details>: на странице тренировки главное — начать заниматься,
 * а форма, развёрнутая по умолчанию, отодвигала бы колоды вниз ради действия,
 * которое нужно один раз.
 */
function newDeckForm() {
    return `
        <details class="card new-deck">
            <summary>${icon('plus', 'icon--sm')} Создать свою колоду</summary>

            <form class="stack" id="new-deck-form" novalidate style="margin-top: 14px">
                <div class="form-alert" id="new-deck-alert" role="alert" hidden></div>

                <div class="form-grid">
                    <label class="field">
                        <span>Название</span>
                        <input type="text" id="deck-title" maxlength="128" placeholder="например, слова с работы">
                    </label>

                    <label class="field">
                        <span>Описание <em class="muted">— необязательно</em></span>
                        <input type="text" id="deck-description" maxlength="512">
                    </label>
                </div>

                <p class="hint">
                    Своя колода тренируется так же, как системная: по ней собирается сессия,
                    ведётся расписание и считается статистика. Слова в неё добавляются
                    со страницы «Слова».
                </p>

                <div class="row">
                    <button type="submit" class="btn btn--primary" id="deck-submit">Создать</button>
                </div>
            </form>
        </details>`;
}

/**
 * Резервная копия личных колод. Скрыта в <details>, потому что это редкое
 * действие, но всегда доступна и при пустом списке — тогда можно восстановить
 * колоды из файла на новом аккаунте или устройстве.
 */
function deckBackupBlock(ownedCount) {
    return `
        <details class="card new-deck deck-backup">
            <summary>${icon('refresh', 'icon--sm')} Экспорт и восстановление личных колод</summary>
            <div class="deck-backup__body">
                <p>
                    Файл содержит только ваши личные колоды: названия, описания и слова
                    с переводом. Системные колоды, пароль и прогресс тренировок в него не входят.
                </p>
                <p class="hint">
                    Восстановление создаёт новые колоды и не удаляет существующие.
                    Прогресс уже знакомых слов остаётся общим для аккаунта.
                </p>
                <div class="deck-backup__actions">
                    <button type="button" class="btn btn--primary" id="export-decks"
                            ${ownedCount === 0 ? 'disabled' : ''}>
                        ${icon('download', 'icon--sm')} Скачать копию
                        ${ownedCount > 0 ? `(${ownedCount})` : ''}
                    </button>
                    <button type="button" class="btn btn--ghost" id="import-decks">
                        ${icon('refresh', 'icon--sm')} Восстановить из файла
                    </button>
                    <input type="file" id="import-decks-file" accept=".json,application/json" hidden>
                </div>
                ${ownedCount === 0
                    ? '<p class="hint">Личных колод пока нет — кнопка скачивания станет доступна после создания первой.</p>'
                    : ''}
            </div>
        </details>`;
}

function bindDeckBackup(container, context, decks) {
    const exportButton = container.querySelector('#export-decks');
    const importButton = container.querySelector('#import-decks');
    const fileInput = container.querySelector('#import-decks-file');

    if (!exportButton || !importButton || !fileInput) {
        return;
    }

    if (decks.some((deck) => deck.isOwned)) {
        exportButton.addEventListener('click', () => exportDecks(exportButton));
    }

    importButton.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => importDeckFile(fileInput, importButton, container, context));
}

async function exportDecks(button) {
    setBusy(button, true, 'Готовим файл…');

    try {
        const backup = await api('/api/decks/export');
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const date = new Date().toISOString().slice(0, 10);

        link.href = url;
        link.download = `englishtrainer-decks-${date}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);

        toast('Файл с личными колодами скачан', 'ok');
    } catch (error) {
        toast(error.message, 'error');
    } finally {
        setBusy(button, false, 'Скачать копию');
    }
}

async function importDeckFile(fileInput, button, container, context) {
    const file = fileInput.files?.[0];
    fileInput.value = '';

    if (!file) {
        return;
    }

    if (file.size > 20 * 1024 * 1024) {
        toast('Файл больше 20 МБ. Выберите резервную копию колод EnglishTrainer.', 'error');
        return;
    }

    let backup;

    try {
        backup = JSON.parse(await file.text());
    } catch {
        toast('Не удалось прочитать JSON. Выберите файл, скачанный кнопкой «Скачать копию».', 'error');
        return;
    }

    if (!backup || backup.formatVersion !== 1 || !Array.isArray(backup.decks) || backup.decks.length === 0) {
        toast('Это не файл резервной копии EnglishTrainer или он повреждён.', 'error');
        return;
    }

    if (backup.decks.length > 200
        || backup.decks.some((deck) => !deck || !Array.isArray(deck.words))) {
        toast('Файл резервной копии повреждён: проверьте список колод и слов.', 'error');
        return;
    }

    const wordCount = backup.decks.reduce((sum, deck) => sum + deck.words.length, 0);
    const confirmed = await confirmAction(
        `Восстановить ${plural(backup.decks.length, ['колоду', 'колоды', 'колод'])} `
        + `(${plural(wordCount, ['слово', 'слова', 'слов'])})? `
        + 'Будут созданы новые колоды, существующие останутся без изменений.',
        {
            title: 'Восстановить колоды из файла?',
            confirmLabel: 'Восстановить',
            cancelLabel: 'Отмена'
        });

    if (!confirmed) {
        return;
    }

    setBusy(button, true, 'Восстанавливаем…');

    try {
        const result = await api('/api/decks/import', { method: 'POST', body: backup });
        toast(
            `Восстановлено колод: ${result.decksImported}, слов: ${result.wordsImported}. `
            + 'Существующие колоды не изменены.',
            'ok');
        await showDecks(container, context);
    } catch (error) {
        setBusy(button, false, 'Восстановить из файла');
        toast(error.message, 'error');
    }
}

/* ── Слова колоды ───────────────────────────────────────────────────────── */

/** Части речи для формы нового слова. Значения совпадают с серверными. */
const PARTS_OF_SPEECH = ['noun', 'verb', 'adjective', 'adverb', 'phrase'];

const PART_NAMES = {
    noun: 'существительное',
    verb: 'глагол',
    adjective: 'прилагательное',
    adverb: 'наречие',
    phrase: 'фраза'
};

async function showDeckWords(container, context, slug) {
    stopSession();

    container.innerHTML = '<p class="hint">Загрузка…</p>';

    try {
        const [deck, words] = await Promise.all([
            api(`/api/decks/${encodeURIComponent(slug)}`),
            api(`/api/decks/${encodeURIComponent(slug)}/words`)
        ]);

        container.innerHTML = `
            <div class="row" style="margin-bottom: 18px">
                <button type="button" class="btn btn--ghost btn--sm" id="back">
                    ${icon('close', 'icon--sm')} К колодам
                </button>
            </div>

            <div class="section-title">
                ${icon('book', 'icon--sm')} ${esc(deck.title)}
                <span class="badge">${words.length}</span>
                ${deck.isOwned ? '<span class="badge badge--brand">своя</span>' : ''}
            </div>

            <p class="hint" style="margin-bottom: 16px">
                ${deck.isOwned
                    ? 'Слова в свою колоду добавляются здесь же. Звёздочка отправляет слово в избранное, '
                      + 'а кнопка с динамиком произносит его вслух.'
                    : 'Звёздочка добавляет слово в избранное: такие слова идут первыми в очереди '
                      + 'повторений и доступны отдельной тренировкой. Кнопка с динамиком произносит слово.'}
            </p>

              ${deck.isOwned ? `${addWordBlock()}${wordImportNotice()}` : ''}

            ${words.length
                ? `<div class="word-list">${words.map((word) => wordRow(word, deck.isOwned)).join('')}</div>`
                : `<div class="card"><p class="hint" style="margin: 0">
                       В колоде пока нет слов — добавьте первое выше.
                   </p></div>`}`;

          container.querySelector('#back').addEventListener('click', () => showDecks(container, context));

        bindSpeakButtons(container);

        container.querySelectorAll('[data-favorite]').forEach((button) => {
            button.addEventListener('click', () => toggleStar(button, button.dataset.favorite));
        });

        if (deck.isOwned) {
            bindWordManagement(container, context, slug);
        }
    } catch (error) {
        container.innerHTML = emptyState({
            iconName: 'bulb',
            title: 'Не удалось загрузить слова',
            text: error.message,
            action: '<button type="button" class="btn btn--primary" id="back">К колодам</button>'
        });

        container.querySelector('#back').addEventListener('click', () => showDecks(container, context));
    }
}

/**
 * Форма добавления слова в свою колоду.
 *
 * Два способа в одном блоке: завести новое слово и найти уже существующее.
 * Разделять их по разным экранам не стоит — человек не знает, есть ли это
 * слово в словаре, и выяснять это переходом туда-обратно неудобно.
 */
function addWordBlock() {
    return `
        <details class="card add-word">
            <summary>${icon('plus', 'icon--sm')} Добавить слово</summary>

            <form class="stack" id="add-word-form" novalidate style="margin-top: 14px">
                <div class="form-alert" id="add-word-alert" role="alert" hidden></div>

                <div class="form-grid">
                    <label class="field">
                        <span>Слово по-английски</span>
                        <input type="text" id="word-lemma" maxlength="64" placeholder="landscape">
                    </label>

                    <label class="field">
                        <span>Перевод</span>
                        <input type="text" id="word-translation" maxlength="128" placeholder="пейзаж">
                    </label>

                    <label class="field">
                        <span>Часть речи</span>
                        <select id="word-pos">
                            ${PARTS_OF_SPEECH.map((part) =>
                                `<option value="${part}">${esc(PART_NAMES[part])}</option>`).join('')}
                        </select>
                    </label>
                </div>

                <div class="row">
                    <button type="submit" class="btn btn--primary" id="word-submit">Добавить</button>
                </div>

                <p class="hint">
                    Словарь общий: если такое слово уже есть, оно будет использовано повторно,
                    а не заведено второй раз — иначе одно слово училось бы дважды.
                </p>
            </form>

            <form class="search-box" id="word-search-form" style="margin-top: 16px">
                <input id="word-search" placeholder="найти слово, которое уже есть в словаре"
                       autocomplete="off">
                <button type="submit" class="btn btn--ghost">${icon('search', 'icon--sm')} Найти</button>
            </form>

            <div id="word-search-results" style="margin-top: 12px"></div>
        </details>

        <details class="card import-words">
            <summary>${icon('download', 'icon--sm')} Импорт списка слов</summary>
            <div class="import-words__body">
                <p>
                    Вставьте список или выберите CSV/TSV-файл. Одна строка — одно слово.
                    Разделитель <code>;</code> или табуляция (Excel). Порядок столбцов:
                    слово; перевод; часть речи; английский пример; русский пример.
                </p>
                <pre class="import-words__sample">hello; привет; phrase
borrow; брать на время; verb; Can I borrow your pen?; Можно взять твою ручку?</pre>
                <p class="hint">
                    Часть речи: noun, verb, adjective, adverb, phrase (или по-русски).
                    Если не указать — будет noun. За один раз до 1000 строк. Строки с ошибками
                    и уже существующие в колоде пропускаются, остальные добавляются.
                </p>
                <label class="field">
                    <span>Слова для добавления</span>
                    <textarea id="import-words-text" rows="7" spellcheck="false"
                              placeholder="borrow; брать на время; verb"></textarea>
                </label>
                <div class="row import-words__actions">
                    <button type="button" class="btn btn--primary" id="import-words-submit">
                        ${icon('plus', 'icon--sm')} Добавить из строк
                    </button>
                    <label class="btn btn--ghost import-words__file">
                        ${icon('download', 'icon--sm')} Выбрать файл
                        <input type="file" id="import-words-file"
                               accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" hidden>
                    </label>
                </div>
                <p class="hint" id="import-words-preview" aria-live="polite"></p>
                <div class="form-alert" id="import-words-alert" role="alert" hidden></div>
            </div>
        </details>`;
}

function bindWordManagement(container, context, slug) {
    container.querySelector('#add-word-form')
        .addEventListener('submit', (event) => addNewWord(event, container, context, slug));

    container.querySelector('#word-search-form')
        .addEventListener('submit', (event) => searchWords(event, container, context, slug));

    container.querySelectorAll('[data-remove-word]').forEach((button) => {
        button.addEventListener('click', () => removeWord(container, context, slug, Number(button.dataset.removeWord)));
    });
    bindWordImport(container, context, slug);
}

/**
 * Разбирает вставленный список до отправки. Чистая функция: её же проверяет
 * js-smoke, а сервер всё равно повторно валидирует каждую строку.
 */
export function parseWordImport(text) {
    const rows = [];
    const issues = [];
    const posAliases = {
        'noun': 'noun', 'существительное': 'noun', 'сущ': 'noun', 'сущ.': 'noun',
        'verb': 'verb', 'глагол': 'verb', 'гл': 'verb', 'гл.': 'verb',
        'adjective': 'adjective', 'прилагательное': 'adjective', 'прил': 'adjective', 'прил.': 'adjective',
        'adverb': 'adverb', 'наречие': 'adverb', 'нареч': 'adverb', 'нареч.': 'adverb',
        'phrase': 'phrase', 'фраза': 'phrase', 'выражение': 'phrase'
    };
    let headerChecked = false;

    String(text ?? '').replace(/\r/g, '').split('\n').forEach((raw, index) => {
        const line = raw.trim();
        if (!line || line.startsWith('#') || line.startsWith('//')) return;

        const separator = line.includes('\t') ? '\t' : ';';
        const parts = line.split(separator).map((part) => part.trim());
        const first = parts[0].toLowerCase();
        const second = (parts[1] ?? '').toLowerCase();

        if (!headerChecked) {
            headerChecked = true;
            if (['слово', 'word', 'lemma', 'английское слово'].includes(first)
                && ['перевод', 'translation', 'meaning'].includes(second)) return;
        }

        if (parts.length < 2 || !parts[0] || !parts[1]) {
            issues.push({ line: index + 1, message: 'Нужны минимум слово и перевод через ; или табуляцию.' });
            return;
        }

        const rawPos = (parts[2] ?? '').toLowerCase().replace(/\s+/g, ' ');
        const partOfSpeech = rawPos ? posAliases[rawPos] : 'noun';
        if (!partOfSpeech) {
            issues.push({ line: index + 1, message: `Неизвестная часть речи «${parts[2]}».` });
            return;
        }

        rows.push({
            line: index + 1,
            lemma: parts[0],
            translation: parts[1],
            partOfSpeech,
            exampleEn: parts[3] || null,
            exampleRu: parts.slice(4).join(separator).trim() || null
        });
    });

    return { rows, issues };
}

function importNoticeHtml(result, extraIssues = []) {
    const skipped = [
        ...extraIssues,
        ...(result.skipped ?? []).map((issue) => ({ line: issue.line, message: issue.message }))
    ].sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
    const summary = result.added > 0
        ? `Добавлено слов: ${result.added}. Новых: ${result.newWordsCreated}, уже были в словаре: ${result.existingWordsReused}.`
        : 'Ни одно слово не добавлено.';

    return `
        <b>${esc(summary)}</b>
        ${skipped.length ? `
            <p style="margin:8px 0 4px">Пропущено строк: ${skipped.length}.</p>
            <ul class="import-issues">
                ${skipped.slice(0, 20).map(issue =>
                    `<li>${issue.line ? `Строка ${issue.line}: ` : ''}${esc(issue.message)}</li>`).join('')}
            </ul>
            ${skipped.length > 20 ? `<p class="hint">Показаны первые 20 из ${skipped.length}.</p>` : ''}`
            : '<p style="margin:8px 0 0">Все строки прошли проверку.</p>'}`;
}

function wordImportNotice() {
    if (!pendingImportNotice) return '';
    const notice = pendingImportNotice;
    pendingImportNotice = null;
    return `<div class="form-alert ${notice.result.added > 0 ? 'form-alert--ok' : 'form-alert--error'} import-result"
                 role="status" tabindex="-1">${importNoticeHtml(notice.result, notice.issues)}</div>`;
}

function bindWordImport(container, context, slug) {
    const textarea = container.querySelector('#import-words-text');
    const submit = container.querySelector('#import-words-submit');
    const file = container.querySelector('#import-words-file');
    const preview = container.querySelector('#import-words-preview');
    const alert = container.querySelector('#import-words-alert');

    const updatePreview = () => {
        const parsed = parseWordImport(textarea.value);
        preview.textContent = parsed.rows.length || parsed.issues.length
            ? `Готово строк: ${parsed.rows.length}. Проблем в разборе: ${parsed.issues.length}.`
            : 'Пока пусто — вставьте строки или выберите файл.';
    };

    textarea.addEventListener('input', updatePreview);
    file.addEventListener('change', async () => {
        const chosen = file.files?.[0];
        file.value = '';
        if (!chosen) return;

        if (chosen.size > 2 * 1024 * 1024) {
            alert.textContent = 'Файл больше 2 МБ. Разделите список или вставьте часть строк вручную.';
            alert.className = 'form-alert form-alert--error';
            alert.hidden = false;
            return;
        }

        textarea.value = await chosen.text();
        alert.hidden = true;
        updatePreview();
    });

    submit.addEventListener('click', async () => {
        if (submit.disabled) return;
        const parsed = parseWordImport(textarea.value);
        alert.hidden = true;

        if (parsed.rows.length === 0) {
            alert.innerHTML = `<b>Нечего добавлять.</b>${parsed.issues.length
                ? `<ul class="import-issues">${parsed.issues.slice(0, 10).map(issue =>
                    `<li>Строка ${issue.line}: ${esc(issue.message)}</li>`).join('')}</ul>` : ''}`;
            alert.className = 'form-alert form-alert--error';
            alert.hidden = false;
            return;
        }

        if (parsed.rows.length > 1000) {
            alert.textContent = 'За один раз можно добавить не больше 1000 строк. Разделите список на части.';
            alert.className = 'form-alert form-alert--error';
            alert.hidden = false;
            return;
        }

        setBusy(submit, true, 'Добавляем…');

        try {
            const result = await api(`/api/decks/${encodeURIComponent(slug)}/words/import`, {
                method: 'POST',
                body: { words: parsed.rows }
            });

            if (result.added > 0) {
                pendingImportNotice = { result, issues: parsed.issues };
                toast(`Добавлено слов: ${result.added}`, 'ok');
                await showDeckWords(container, context, slug);
            } else {
                alert.innerHTML = importNoticeHtml(result, parsed.issues);
                alert.className = 'form-alert form-alert--error';
                alert.hidden = false;
                setBusy(submit, false, 'Добавить из строк');
            }
        } catch (error) {
            alert.textContent = error.message;
            alert.className = 'form-alert form-alert--error';
            alert.hidden = false;
            setBusy(submit, false, 'Добавить из строк');
        }
    });
}

async function addNewWord(event, container, context, slug) {
    event.preventDefault();

    const submit = container.querySelector('#word-submit');

    if (submit.disabled) {
        return;
    }

    const lemma = container.querySelector('#word-lemma').value.trim();
    const translation = container.querySelector('#word-translation').value.trim();
    const partOfSpeech = container.querySelector('#word-pos').value;

    setNotice(container, 'add-word-alert', '');

    if (!lemma || !translation) {
        setNotice(container, 'add-word-alert', 'Нужны и слово, и перевод.');
        return;
    }

    setBusy(submit, true, 'Добавляем…');

    try {
        await api(`/api/decks/${encodeURIComponent(slug)}/words`, {
            method: 'POST',
            body: { word: { lemma, translation, partOfSpeech } }
        });

        toast('Слово добавлено', 'ok');
        await showDeckWords(container, context, slug);
    } catch (error) {
        setNotice(container, 'add-word-alert', error.message);
        setBusy(submit, false, 'Добавить');
    }
}

async function searchWords(event, container, context, slug) {
    event.preventDefault();

    const query = container.querySelector('#word-search').value.trim();
    const slot = container.querySelector('#word-search-results');

    slot.innerHTML = '<p class="hint">Ищем…</p>';

    try {
        const found = await api(`/api/words?query=${encodeURIComponent(query)}`);

        slot.innerHTML = found.length
            ? `<div class="word-list">
                   ${found.map((word) => `
                       <div class="word-row">
                           <div class="word-row__main">
                               <span class="word-row__lemma">${esc(word.lemma)}</span>
                               <div class="word-row__translation">${esc(word.primaryTranslation)}</div>
                           </div>
                           <div class="word-row__side">
                               <span class="badge">${esc(PART_NAMES[word.partOfSpeech] ?? word.partOfSpeech)}</span>
                               ${speakButton(word.lemma)}
                               <button type="button" class="btn btn--ghost btn--sm" data-add-word="${word.id}">
                                   ${icon('plus', 'icon--sm')} Добавить
                               </button>
                           </div>
                       </div>`).join('')}
               </div>`
            : '<p class="hint">Ничего не нашлось. Заведите слово как новое — оно попадёт в словарь.</p>';

        bindSpeakButtons(slot);

        slot.querySelectorAll('[data-add-word]').forEach((button) => {
            button.addEventListener('click', () => addExistingWord(container, context, slug, Number(button.dataset.addWord)));
        });
    } catch (error) {
        slot.innerHTML = `<p class="hint">${esc(error.message)}</p>`;
    }
}

async function addExistingWord(container, context, slug, wordId) {
    try {
        await api(`/api/decks/${encodeURIComponent(slug)}/words`, {
            method: 'POST',
            body: { wordId }
        });

        toast('Слово добавлено в колоду', 'ok');
        await showDeckWords(container, context, slug);
    } catch (error) {
        toast(error.message, 'error');
    }
}

async function removeWord(container, context, slug, wordId) {
    try {
        await api(`/api/decks/${encodeURIComponent(slug)}/words/${wordId}`, { method: 'DELETE' });

        toast('Слово убрано из колоды', 'ok');
        await showDeckWords(container, context, slug);
    } catch (error) {
        toast(error.message, 'error');
    }
}

function wordRow(word, owned = false) {
    const translation = word.translations?.map((item) => item.text).join(', ') ?? '';

    return `
        <div class="word-row">
            <div class="word-row__main">
                <div>
                    <span class="word-row__lemma">${esc(word.lemma)}</span>
                    ${word.ipaUk ? `<span class="word-row__ipa">${esc(word.ipaUk)}</span>` : ''}
                </div>
                <div class="word-row__translation">${esc(translation)}</div>
            </div>
            <div class="word-row__side">
                ${word.level && word.level !== 0 ? `<span class="badge">${esc(levelName(word.level))}</span>` : ''}
                ${speakButton(word.lemma)}
                ${starButton(word.id, isFavorite(word.id))}
                ${owned ? `
                    <button type="button" class="star" data-remove-word="${word.id}"
                            title="Убрать из колоды">${icon('close')}</button>` : ''}
            </div>
        </div>`;
}

/**
 * Кнопка прослушивания слова.
 *
 * Показывается только там, где браузер умеет синтез речи. В остальных случаях
 * кнопка, которая молчит, хуже её отсутствия: человек решит, что сломалась
 * озвучка, а не браузер.
 */
function speakButton(lemma) {
    if (!canSpeak() || !lemma) {
        return '';
    }

    return `
        <button type="button" class="word-row__speak" data-speak="${esc(lemma)}"
                title="Прослушать" aria-label="Прослушать ${esc(lemma)}">
            ${icon('volume', 'icon--sm')}
        </button>`;
}

/** Обработчик один на всю разметку: слов в колоде бывает много. */
function bindSpeakButtons(root) {
    root.querySelectorAll('[data-speak]').forEach((button) => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            speak(button.dataset.speak);
        });
    });
}

/* ── Мелкие помощники страницы ──────────────────────────────────────────── */

/** Сообщение внутри формы. Локальная копия помощника оболочки для её же разметки. */
function setNotice(container, id, message) {
    const element = container.querySelector(`#${id}`);

    if (!element) {
        return;
    }

    element.textContent = message;
    element.className = 'form-alert form-alert--error';
    element.hidden = !message;
}

function setBusy(button, busy, idleText) {
    button.disabled = busy;
    button.textContent = busy ? 'Отправляем…' : idleText;
}

function levelName(level) {
    // CefrLevel на сервере — перечисление, в JSON приходит числом.
    return ['—', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'][level] ?? '';
}

async function toggleStar(button, rawWordId) {
    const wordId = Number(rawWordId);

    try {
        const value = await toggleFavorite(wordId);

        button.classList.toggle('is-on', value);
        button.setAttribute('aria-pressed', String(value));

        // Набор избранного изменился — пусть следующая отрисовка его учтёт.
        await refreshFavorites();
    } catch (error) {
        toast(error.message, 'error');
    }
}

/* ── Сессия ─────────────────────────────────────────────────────────────── */

export async function startSession(container, context, deckId, cram = false, onlyDue = false) {
    container.innerHTML = '<p class="hint">Собираем очередь…</p>';

    // Параметры собираются через URLSearchParams, а не склейкой строки: пустой
    // deckId превратился бы в «deckId=null», и сервер не смог бы разобрать число.
    const params = new URLSearchParams();
    if (deckId) {
        params.set('deckId', deckId);
    }
    if (cram) {
        params.set('cram', 'true');
    }
    if (onlyDue) {
        params.set('onlyDue', 'true');
    }

    const query = params.toString();

    try {
        const session = await api(`/api/study/session${query ? `?${query}` : ''}`);

        // Пустая очередь — это не «сессия закончена». Человек ничего не прошёл,
        // и говорить ему «прогресс сохранён» было бы неправдой: раньше именно
        // так и получался замкнутый круг из «сессии закончена» и «ещё сессию».
        if (session.totalItems === 0) {
            showNothingToStudy(container, context, session, deckId);
            return;
        }

        runSession(container, session, (reason, stats) => afterSession(container, context, reason, stats));
    } catch (error) {
        toast(error.message, 'error');
        await showDecks(container, context);
    }
}

/*
 * Экран «повторять нечего»: показывает, когда придёт следующее повторение,
 * и даёт возможность заниматься вне расписания. Без этого человек упирается
 * в тупик: карточек нет, а почему и что делать — непонятно.
 *
 * Колода передаётся дальше: тренировка вне расписания должна остаться той же
 * колодой, а не превращаться в общую — иначе выбранная тема теряется ровно там,
 * где человек её и выбрал.
 */
function showNothingToStudy(container, context, session, deckId) {
    stopSession();

    const next = session.nextDueAtUtc ? formatNextDue(session.nextDueAtUtc) : null;

    container.innerHTML = `
        <div class="card" style="text-align: center; padding: 32px">
            <div class="empty__icon" style="margin-bottom: 16px">${icon('check')}</div>
            <h2>На сегодня всё</h2>
            <p class="hint" style="margin-bottom: 22px">
                ${next
                    ? `Повторять пока нечего: следующее повторение — ${esc(next)}.`
                    : 'В изучении ещё нет ни одного слова.'}
            </p>
            <div class="row" style="justify-content: center">
                <button type="button" class="btn btn--primary" id="cram">
                    ${icon('play', 'icon--sm')} Учить вне расписания
                </button>
                <button type="button" class="btn btn--ghost" id="to-decks">К колодам</button>
            </div>
            <p class="hint" style="margin-top: 16px">
                Интервалы расставлены так, чтобы повторения не скапливались в один день.
                Тренировка вне расписания берёт слова с самым близким сроком; ответы
                учитываются в прогрессе как обычные.
            </p>
        </div>`;

    container.querySelector('#cram')
        .addEventListener('click', () => startSession(container, context, deckId ?? null, true));
    container.querySelector('#to-decks').addEventListener('click', () => showDecks(container, context));
}

/* «Сегодня в 18:40», «завтра в 09:15» или полная дата — как понятнее человеку. */
function formatNextDue(isoUtc) {
    const due = new Date(isoUtc);

    if (Number.isNaN(due.getTime())) {
        return 'скоро';
    }

    const now = new Date();
    const time = due.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

    if (due.toDateString() === now.toDateString()) {
        return `сегодня в ${time}`;
    }

    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);

    if (due.toDateString() === tomorrow.toDateString()) {
        return `завтра в ${time}`;
    }

    return `${due.toLocaleDateString('ru-RU')} в ${time}`;
}

async function afterSession(container, context, reason, stats = null) {
    if (reason === 'finished') {
        await showSummary(container, context, stats);
        return;
    }

    await showDecks(container, context);
}

async function showSummary(container, context, stats = null) {
    stopSession();

    try {
        const summary = await api('/api/stats/summary');
        const profile = await api('/api/me');

        container.innerHTML = `
            <div class="card" style="text-align: center; padding: 32px">
                <div class="empty__icon" style="margin-bottom: 16px">${icon('check')}</div>
                <h2 id="summary-title" tabindex="-1">Сессия закончена</h2>
                <p class="hint" style="margin-bottom: 22px">
                    ${stats?.answered
                        ? `В этой тренировке: ${stats.correct} из ${stats.answered} верно, точность ${stats.accuracy}%.`
                        : 'Прогресс сохранён, время следующих повторений пересчитано.'}
                </p>
                <div class="row" style="justify-content: center">
                    <button type="button" class="btn btn--primary" id="again">
                        ${icon('refresh', 'icon--sm')} Ещё сессию
                    </button>
                    <button type="button" class="btn btn--ghost" id="favorites">
                        ${icon('star', 'icon--sm')} Избранное
                    </button>
                </div>
            </div>

            <div class="stat-grid" style="margin-top: 20px">
                ${statTile(summary.learnedCards, 'выучено', 'accent', '/words/learned')}
                ${statTile(summary.cardsInProgress, 'в работе', '', '/words/in-progress')}
                ${statTile(summary.dueNow, 'пора повторить', '', '/words/due')}
            ${statTile(reviewedTodayLabel(summary), 'ответов сегодня')}
            ${statTile(`${summary.accuracyLast30Days}%`, 'удержание', '', '/progress')}
                ${statTile(`🔥 ${summary.currentStreak}`, 'серия дней', 'flame')}
            </div>

            <p class="hint">
                Всего в изучении ${plural(profile.totalCards, ['слово', 'слова', 'слов'])}
                · серия ${plural(profile.currentStreak, ['день', 'дня', 'дней'])}.
            </p>`;

        container.querySelector('#again').addEventListener('click', () => showDecks(container, context));
        container.querySelector('#favorites').addEventListener('click', () => context.navigate('favorites'));
        window.scrollTo({ top: 0, left: 0 });
        container.querySelector('#summary-title')?.focus({ preventScroll: true });
    } catch (error) {
        toast(error.message, 'error');
        await showDecks(container, context);
    }
}

export { showDecks, showDeckWords };
