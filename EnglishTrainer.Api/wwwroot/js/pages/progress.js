/*
 * Подробное удержание. Страница намеренно объясняет, что число означает:
 * «удержание» здесь — доля ответов без оценки «забыл» в журнале SM-2,
 * а не школьная оценка и не обещание знания.
 */

import { api } from '../api.js';
import { esc, icon, emptyState } from '../ui.js';

const INTERVAL_LABELS = {
    'new': 'Первое знакомство',
    'same-day': 'В тот же день',
    '1-3': 'Через 1–3 дня',
    '4-7': 'Через 4–7 дней',
    '8-20': 'Через 8–20 дней',
    '21+': 'Через 21 день и позже'
};

const EXERCISE_LABELS = {
    0: 'Выбор перевода',
    1: 'Ввод по переводу',
    2: 'Аудирование слова',
    3: 'Написание',
    4: 'Слово в контексте',
    5: 'Аудирование предложения'
};

const ACTIVITY_DAYS = 365;
const activityDateFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric', month: 'long', year: 'numeric'
});

export async function render(container, context) {
    await load(container, context, 90);
}

async function load(container, context, days) {
    container.innerHTML = '<p class="hint">Загрузка…</p>';

    try {
        const today = new Date();
        const first = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (ACTIVITY_DAYS - 1));
        const [data, activity] = await Promise.all([
            api(`/api/stats/retention?days=${days}`),
            api(`/api/stats/activity?from=${localDateKey(first)}&to=${localDateKey(today)}`)
        ]);
        const percent = Math.round(data.accuracy * 100);
        const empty = data.reviewed === 0;

        container.innerHTML = `
            <div class="row progress-toolbar">
                <button type="button" class="btn btn--ghost btn--sm" id="progress-back">
                    ${icon('user', 'icon--sm')} К профилю
                </button>
                <label class="progress-period">
                    <span>Период</span>
                    <select id="retention-days" aria-label="Период статистики удержания">
                        ${[30, 90, 180].map(value =>
                            `<option value="${value}" ${value === days ? 'selected' : ''}>${value} дней</option>`).join('')}
                    </select>
                </label>
            </div>

            <p class="hint progress-lead">
                <b>Удержание</b> — доля повторений, после которых вы не нажали
                «Не знаю» и не забыли слово. Это не экзаменационная оценка:
                число подсказывает, какие интервалы и упражнения стоит потренировать.
                Используется журнал SM-2, FSRS не внедряется.
            </p>

            ${activityPanel(activity)}

            ${empty
                ? emptyState({
                    iconName: 'chart',
                    title: 'Данных за этот период пока нет',
                    text: 'Ответьте на несколько карточек — здесь появится удержание по интервалам, упражнениям и дням. Старые ответы тоже сохраняются в журнале.',
                    action: `<button type="button" class="btn btn--primary" id="progress-study">${icon('play', 'icon--sm')} К тренировке</button>`
                })
                : `
                    <div class="stat-grid progress-summary">
                        <div class="stat stat--accent"><b>${percent}%</b><span>удержание за ${data.days} дней</span></div>
                        <div class="stat"><b>${data.reviewed}</b><span>ответов в журнале</span></div>
                        <div class="stat"><b>${data.kept}</b><span>без «забыл»</span></div>
                        <div class="stat"><b>${data.again}</b><span>оценок «забыл»</span></div>
                    </div>

                    <p class="hint">
                        В журнале: «забыл» — ${data.again}, «трудно» — ${data.hard},
                        «хорошо» — ${data.good}, «легко» — ${data.easy}.
                        ${data.reviewed < 20 ? 'Пока ответов мало — относитесь к процентам как к первым наблюдениям, а не к выводу.' : ''}
                    </p>

                    <div class="section-title">${icon('chart', 'icon--sm')} Удержание по дням</div>
                    ${dailyChart(data.daily)}

                    <div class="section-title">${icon('refresh', 'icon--sm')} После какого интервала вспомнили</div>
                    ${breakdown(data.byInterval.map(bucket => ({
                        label: INTERVAL_LABELS[bucket.key] ?? bucket.key,
                        reviewed: bucket.reviewed,
                        accuracy: bucket.accuracy
                    })), 'Интервал')}

                    <div class="section-title">${icon('book', 'icon--sm')} Где именно забываем</div>
                    ${breakdown(data.byExercise.map(bucket => ({
                        label: EXERCISE_LABELS[bucket.exercise] ?? `Упражнение ${bucket.exercise}`,
                        reviewed: bucket.reviewed,
                        accuracy: bucket.accuracy
                    })), 'Упражнение')}

                    <p class="hint progress-note">
                        Сравнивайте срезы с примерно одинаковым числом ответов.
                        20 ответов после интервала говорят больше, чем один.
                        Смена упражнений — часть запоминания, а не отдельная оценка способностей.
                    </p>
                    <div class="row">
                        <button type="button" class="btn btn--primary" id="progress-study">
                            ${icon('play', 'icon--sm')} Продолжить тренировку
                        </button>
                    </div>
                `}`;

        container.querySelector('#progress-back')
            .addEventListener('click', () => context.navigate('profile'));
        container.querySelector('#progress-study')?.addEventListener('click', () => context.navigate('study'));
        container.querySelector('#retention-days').addEventListener('change', (event) => {
            void load(container, context, Number(event.target.value));
        });
        const activityScroll = container.querySelector('#activity-scroll');
        if (activityScroll) activityScroll.scrollLeft = activityScroll.scrollWidth;
    } catch (error) {
        container.innerHTML = emptyState({
            iconName: 'chart',
            title: 'Не удалось загрузить статистику',
            text: error.message,
            action: `<button type="button" class="btn btn--primary" id="progress-retry">Повторить</button>`
        });
        container.querySelector('#progress-retry')
            .addEventListener('click', () => void load(container, context, days));
    }
}

function localDateKey(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Календарь как в GitHub: 365 дней, столбец — неделя, строка — день недели.
 * Для простоты и честности бинарная шкала: серый — ответов не было, зелёный —
 * был хотя бы один. Пропуски не выдумываются: пустые клетки до понедельника
 * нужны только для ровной сетки.
 */
function activityPanel(activity) {
    const days = Array.isArray(activity?.days) ? activity.days : [];
    const activeDays = days.filter((day) => Number(day.reviewedCount) > 0).length;
    const totalAnswers = days.reduce((sum, day) => sum + Number(day.reviewedCount || 0), 0);
    const firstWeekday = days.length
        ? (new Date(`${days[0].date}T00:00:00`).getDay() + 6) % 7
        : 0;
    const leading = Array.from({ length: firstWeekday }, () =>
        '<span class="activity-cell activity-cell--empty" aria-hidden="true"></span>').join('');
    const cells = days.map((day) => {
        const count = Number(day.reviewedCount || 0);
        const date = new Date(`${day.date}T00:00:00`);
        const label = `${activityDateFormatter.format(date)}: ${count > 0
            ? `${count} ${count === 1 ? 'ответ' : 'ответов'}`
            : 'ответов не было'}`;

        return `<span class="activity-cell ${count > 0 ? 'is-active' : ''}"
                      role="listitem" aria-label="${esc(label)}" title="${esc(label)}"></span>`;
    }).join('');

    return `
        <section class="activity-panel" aria-labelledby="activity-title">
            <div class="activity-panel__head">
                <div>
                    <p class="eyebrow">Ритм занятий</p>
                    <h2 id="activity-title">Календарь активности</h2>
                </div>
                <div class="activity-panel__stat">
                    <b>${activeDays}</b>
                    <span>${activeDays === 1 ? 'день с ответами' : 'дней с ответами'} за год</span>
                </div>
            </div>
            <p class="hint activity-panel__lead">
                ${totalAnswers > 0
                    ? `За последние 12 месяцев — ${totalAnswers} ${totalAnswers === 1 ? 'ответ' : 'ответов'}. Зелёная клетка означает, что в этот день вы ответили хотя бы на одну карточку.`
                    : 'Пока календарь пустой. Ответьте на одну карточку — сегодняшняя клетка станет зелёной.'}
            </p>
            <div class="activity-scroll" id="activity-scroll" tabindex="0"
                 aria-label="Календарь ответов за последние 12 месяцев">
                <div class="activity-grid" role="list"
                     aria-label="Дни с занятиями. ${activeDays} из ${days.length} дней с ответами.">
                    ${leading}${cells}
                </div>
            </div>
            <div class="activity-legend" aria-hidden="true">
                <span>Нет ответов</span>
                <i class="activity-cell"></i>
                <i class="activity-cell is-active"></i>
                <span>Был ответ</span>
            </div>
        </section>`;
}

function breakdown(rows, ariaLabel) {
    if (!rows.length) {
        return '<p class="hint">За этот период ответов этого вида ещё не было.</p>';
    }

    return `
        <div class="retention-breakdown" role="group" aria-label="${esc(ariaLabel)}">
            ${rows.map(row => {
                const percent = Math.round(row.accuracy * 100);
                return `
                    <div class="retention-row">
                        <span class="retention-row__label">${esc(row.label)}
                            <small>${row.reviewed} ${row.reviewed === 1 ? 'ответ' : 'ответов'}</small>
                        </span>
                        <span class="retention-row__track" aria-hidden="true">
                            <span style="width:${percent}%"></span>
                        </span>
                        <b class="retention-row__value">${percent}%</b>
                    </div>`;
            }).join('')}
        </div>`;
}

function dailyChart(points) {
    if (!points.length) {
        return '<p class="hint">За этот период ежедневных данных пока нет.</p>';
    }

    // Для графика достаточно последних 30 дней с ответами; пропуски не
    // притворяются нулевым удержанием — в журнале их просто нет.
    const recent = points.slice(-30);
    return `
        <div class="retention-chart" role="img"
             aria-label="Удержание по дням. Высота столбца — доля ответов без оценки забыл; подписи показывают день и процент.">
            ${recent.map(point => {
                const percent = Math.round(point.accuracy * 100);
                return `
                    <div class="retention-chart__col"
                         title="${esc(point.date)}: ${percent}%, ответов: ${point.reviewed}">
                        <span class="retention-chart__value">${percent}%</span>
                        <span class="retention-chart__track" aria-hidden="true">
                            <span style="height:${Math.max(4, percent)}%"></span>
                        </span>
                        <small>${esc(point.date.slice(5))}</small>
                    </div>`;
            }).join('')}
        </div>`;
}
