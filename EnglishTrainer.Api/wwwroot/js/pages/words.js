/*
 * Страницы прогресса: «В работе», «Пора повторить», «Выучено».
 *
 * Это не отдельные копии одной вёрстки, а один экран с тремя срезами. Отличие —
 * подпись, наличие срока повторения и кнопка запуска повторения; сами слова,
 * озвучка и карточка с примерами общие.
 */

import { api } from '../api.js';
import {
    esc, icon, humanInterval, formatDate, emptyState
} from '../ui.js';
import { canSpeak, speak } from '../speech.js';
import { startSession } from './study.js';

const SCOPES = {
    'in-progress': {
        title: 'В работе',
        description: 'Слова, которые уже начаты, но ещё не перешли в выученные.',
        showDue: true,
        start: false
    },
    due: {
        title: 'Пора повторить',
        description: 'Слова, срок повторения которых уже наступил.',
        showDue: true,
        start: true
    },
    learned: {
        title: 'Выучено',
        description: 'Слова с интервалом повторения больше месяца.',
        showDue: false,
        start: false
    }
};

export async function render(container, context) {
    const scope = scopeFromPath();
    const meta = SCOPES[scope] ?? SCOPES['in-progress'];

    bindWordDialog();
    container.innerHTML = '<p class="hint">Загрузка…</p>';

    try {
        const items = await api(`/api/stats/words?scope=${encodeURIComponent(scope)}`);

        container.innerHTML = `
            <div class="row" style="margin-bottom: 18px">
                <button type="button" class="btn btn--ghost btn--sm" id="words-back">
                    ${icon('close', 'icon--sm')} К тренировке
                </button>
            </div>

            <div class="section-title">
                ${icon(scope === 'learned' ? 'check' : 'book', 'icon--sm')} ${esc(meta.title)}
                <span class="badge">${items.length}</span>
            </div>

            <p class="hint words-lead">${esc(meta.description)}</p>

            ${items.length ? `
                <div class="card words-filters">
                    <label class="field words-filters__search">
                        <span>Поиск по словам и переводам</span>
                        <input type="search" id="words-query" placeholder="например, travel или путешествие"
                               autocomplete="off">
                    </label>
                    <label class="field">
                        <span>Часть речи</span>
                        <select id="words-pos">
                            <option value="">Любая</option>
                            <option value="noun">Существительное</option>
                            <option value="verb">Глагол</option>
                            <option value="adjective">Прилагательное</option>
                            <option value="adverb">Наречие</option>
                            <option value="phrase">Фраза</option>
                        </select>
                    </label>
                    <label class="field">
                        <span>Уровень</span>
                        <select id="words-level">
                            <option value="">Любой</option>
                            <option value="1">A1</option><option value="2">A2</option>
                            <option value="3">B1</option><option value="4">B2</option>
                            <option value="5">C1</option><option value="6">C2</option>
                        </select>
                    </label>
                    <label class="field">
                        <span>Сортировка</span>
                        <select id="words-sort">
                            <option value="due">Скоро повторять</option>
                            <option value="alpha">По алфавиту</option>
                            <option value="progress">Самый большой интервал</option>
                        </select>
                    </label>
                </div>
                <p class="hint words-count" id="words-count" aria-live="polite"></p>
                <div id="words-results"></div>`
                : ''}

            ${meta.start && items.length
                ? `<div class="row words-start">
                       <button type="button" class="btn btn--primary" id="start-due">
                           ${icon('play', 'icon--sm')} Начать повторение
                       </button>
                   </div>`
                : ''}

            ${items.length ? '' : wordsEmptyState(scope)}`;

        container.querySelector('#words-back')
            .addEventListener('click', () => context.navigate('study'));

        if (meta.start && items.length) {
            container.querySelector('#start-due')
                .addEventListener('click', () => startSession(container, context, undefined, false, true));
        }

        container.querySelector('#words-empty-study')?.addEventListener('click', () => {
            context.navigate('study');
        });

        if (items.length) {
            bindWordFilters(container, items, meta);
        }
    } catch (error) {
        container.innerHTML = emptyState({
            iconName: 'bulb',
            title: 'Не удалось загрузить слова',
            text: error.message,
            action: '<button type="button" class="btn btn--primary" id="words-retry">Повторить</button>'
        });

        container.querySelector('#words-retry')
            .addEventListener('click', () => render(container, context));
    }
}

/** Чистая сортировка/фильтрация: используется экраном слов и js-smoke. */
export function filterWordItems(items, filters = {}) {
    const query = String(filters.query ?? '').trim().toLowerCase().replaceAll('ё', 'е');
    const pos = filters.pos ?? '';
    const level = filters.level ? Number(filters.level) : null;
    const sort = filters.sort ?? 'due';

    return items
        .filter((item) => {
            const word = item.word;

            if (pos && word.partOfSpeech !== pos) return false;
            if (level !== null && Number(word.level) !== level) return false;
            if (!query) return true;

            const haystack = [
                word.lemma,
                ...(word.translations ?? []).map((translation) => translation.text)
            ].join(' ').toLowerCase().replaceAll('ё', 'е');
            return haystack.includes(query);
        })
        .sort((left, right) => {
            if (sort === 'alpha') {
                return left.word.lemma.localeCompare(right.word.lemma, 'en');
            }

            if (sort === 'progress') {
                return Number(right.intervalDays ?? 0) - Number(left.intervalDays ?? 0);
            }

            return Date.parse(left.dueAtUtc ?? 0) - Date.parse(right.dueAtUtc ?? 0);
        });
}

function bindWordFilters(container, items, meta) {
    const query = container.querySelector('#words-query');
    const pos = container.querySelector('#words-pos');
    const level = container.querySelector('#words-level');
    const sort = container.querySelector('#words-sort');
    const results = container.querySelector('#words-results');
    const count = container.querySelector('#words-count');

    const apply = () => {
        const filters = {
            query: query.value,
            pos: pos.value,
            level: level.value,
            sort: sort.value
        };
        const visible = filterWordItems(items, filters);
        const active = Boolean(filters.query.trim() || filters.pos || filters.level);

        count.textContent = `Показано ${visible.length} из ${items.length} слов${active ? ' · фильтры включены' : ''}`;
        results.innerHTML = visible.length
            ? `<div class="word-list word-list--progress">${visible.map((item) => wordRow(item)).join('')}</div>`
            : `<div class="card words-no-match" role="status">
                   <p class="hint" style="margin-top:0">Среди ваших слов нет подходящих. Попробуйте изменить запрос или сбросить фильтры.</p>
                   <button type="button" class="btn btn--ghost btn--sm" id="words-clear-filters">Сбросить фильтры</button>
               </div>`;

        bindSpeakButtons(results);
        bindWordRows(results, visible, meta);
        results.querySelector('#words-clear-filters')?.addEventListener('click', () => {
            query.value = '';
            pos.value = '';
            level.value = '';
            sort.value = 'due';
            apply();
            query.focus();
        });
    };

    query.addEventListener('input', apply);
    pos.addEventListener('change', apply);
    level.addEventListener('change', apply);
    sort.addEventListener('change', apply);
    apply();
}

function wordsEmptyState(scope) {
    const content = scope === 'due'
        ? {
            iconName: 'check',
            title: 'Сейчас повторять нечего',
            text: 'Все начатые слова ждут своего срока. Можно выбрать другую колоду и начать новые слова — они тоже попадут в расписание.',
            actionText: 'Выбрать колоду'
        }
        : scope === 'learned'
            ? {
                iconName: 'book',
                title: 'Выученных слов пока нет',
                text: 'Слово становится выученным, когда интервал повторения достигает месяца. Продолжайте тренировки — и здесь появится ваш прогресс.',
                actionText: 'К тренировке'
            }
            : {
                iconName: 'book',
                title: 'В работе пока нет слов',
                text: 'Начните короткую тренировку — слова, которые вы уже увидели, появятся здесь вместе со сроком следующего повторения.',
                actionText: 'Начать тренировку'
            };

    return emptyState({
        ...content,
        action: `<button type="button" class="btn btn--primary" id="words-empty-study">${icon('play', 'icon--sm')} ${content.actionText}</button>`
    });
}

function scopeFromPath() {
    // '/words/learned' → 'learned'. Пусто после /words — раздел «в работе»,
    // он же значение по умолчанию: на него ведёт пункт «Слова» из тренировки.
    const part = location.pathname.replace(/^\/words\/?/, '').split('/')[0];
    return part || 'in-progress';
}

function wordRow(item) {
    const word = item.word;
    const translation = word.translations
        ?.map((entry) => entry.text)
        .filter(Boolean)
        .join(', ') ?? '';
    const level = levelName(word.level);
    const isNew = item.phase === 0;

    return `
        <article class="word-row word-row--clickable" data-word-id="${word.id}"
                 tabindex="0" role="button" aria-label="Открыть примеры слова ${esc(word.lemma)}">
            <div class="word-row__main">
                <div class="word-row__lemma-line">
                    <span class="word-row__lemma">${esc(word.lemma)}</span>
                </div>
                <div class="word-row__translation">${esc(translation)}</div>
            </div>
            <div class="word-row__side">
                ${isNew ? '<span class="badge badge--new">новое</span>' : ''}
                ${level ? `<span class="badge">${esc(level)}</span>` : ''}
                ${speakButton(word.lemma)}
            </div>
        </article>`;
}

function levelName(level) {
    // CefrLevel на сервере — перечисление, в JSON приходит числом.
    return ['—', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'][level] ?? '';
}

function dueBadge(value) {
    if (!value) {
        return '';
    }

    const due = new Date(value);
    const days = (due.getTime() - Date.now()) / 86_400_000;

    if (days <= 0) {
        return `<span class="badge badge--due" title="Пора повторить">пора повторить</span>`;
    }

    return `<span class="badge" title="${esc(formatDate(value))}">${esc(humanInterval(days))}</span>`;
}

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

function bindSpeakButtons(root) {
    root.querySelectorAll('[data-speak]').forEach((button) => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            speak(button.dataset.speak);
        });
    });
}

function bindWordRows(container, items, meta) {
    const byId = new Map(items.map((item) => [String(item.word.id), item]));

    container.querySelectorAll('[data-word-id]').forEach((row) => {
        const item = byId.get(row.dataset.wordId);

        if (!item) {
            return;
        }

        row.addEventListener('click', (event) => {
            if (event.target.closest('button')) {
                return;
            }

            void openWord(item, meta);
        });

        row.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                void openWord(item, meta);
            }
        });
    });
}

/* ── Карточка слова с примерами ─────────────────────────────────────────── */

function bindWordDialog() {
    const dialog = document.getElementById('word-dialog');

    if (!dialog || dialog.dataset.bound === '1') {
        return;
    }

    dialog.dataset.bound = '1';

    dialog.querySelector('#word-dialog-close')
        .addEventListener('click', () => dialog.close());

    // Клик по затемнению — тоже закрытие: на телефоне до крестика ещё дотянуться.
    dialog.addEventListener('click', (event) => {
        if (event.target === dialog) {
            dialog.close();
        }
    });
}

async function openWord(item, meta) {
    const dialog = document.getElementById('word-dialog');
    const content = document.getElementById('word-dialog-content');

    if (!dialog || !content) {
        return;
    }

    content.innerHTML = '<p class="hint" style="margin: 0">Загрузка…</p>';

    if (!dialog.open) {
        dialog.showModal();
    }

    try {
        const word = await api(`/api/words/${item.word.id}`);
        const transcription = [word.ipaUk, word.ipaUs].filter(Boolean).join(' · ');
        const level = levelName(word.level);
        const isNew = item.phase === 0;
        const due = meta.showDue ? dueBadge(item.dueAtUtc) : '';

        content.innerHTML = `
            <div class="word-dialog__head">
                <div>
                    <h2>${esc(word.lemma)}</h2>
                    ${transcription ? `<p class="word-dialog__ipa">${esc(transcription)}</p>` : ''}
                </div>
                ${speakButton(word.lemma)}
            </div>

            <div class="word-dialog__meta">
                ${isNew ? '<span class="badge badge--new">новое</span>' : ''}
                ${level ? `<span class="badge">${esc(level)}</span>` : ''}
                ${due}
            </div>

            <div class="word-dialog__translations">
                ${word.translations
                    .map((translation) => `
                        <span class="badge ${translation.isPrimary ? 'badge--brand' : ''}">
                            ${esc(translation.text)}${translation.sense ? ` · ${esc(translation.sense)}` : ''}
                        </span>`)
                    .join('')}
            </div>

            <div class="section-title">Примеры</div>

            ${word.examples.length
                ? `<div class="word-examples">
                       ${word.examples.map(exampleMarkup).join('')}
                   </div>`
                : '<p class="hint">Примеров пока нет.</p>'}`;

        bindSpeakButtons(content);
    } catch (error) {
        content.innerHTML = `<p class="hint" style="margin: 0">${esc(error.message)}</p>`;
    }
}

function exampleMarkup(example) {
    return `
        <div class="word-example">
            <p class="word-example__en">${esc(example.textEn)}</p>
            ${example.textRu ? `<p class="word-example__ru">${esc(example.textRu)}</p>` : ''}
            ${example.audioUrl
                ? `<audio controls preload="none" src="${esc(example.audioUrl)}"></audio>`
                : ''}
            ${example.attribution
                ? `<p class="hint word-example__source">${esc(example.attribution)}</p>`
                : ''}
        </div>`;
}
