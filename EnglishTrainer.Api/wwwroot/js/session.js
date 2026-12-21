/*
 * Прохождение сессии: показ карточки, проверка ответа, разбор.
 *
 * Один и тот же код обслуживает обычную тренировку и тренировку по избранному:
 * отличается только способ получения сессии.
 */

import { api, ApiError } from './api.js';
import { isFavorite, toggleFavorite } from './state.js';
import {
    canSpeak, getListeningMode, setListeningMode, speak, stopSpeaking
} from './speech.js';
import { hideBackButton, showBackButton } from './telegram.js';
import {
    esc, icon, toast, humanInterval, kindLabel, exerciseLabel, starButton
} from './ui.js';

/**
 * Значение <c>ExerciseKind.Listening</c> в перечислении на сервере.
 *
 * Число, а не строка: сервер отдаёт перечисление числом, и это осознанный
 * выбор — так же устроены Kind и Rating. Константа названа, потому что
 * «card.exercise === 2» в условии не читается.
 */
const LISTENING = 2;
const CONTEXT_CHOICE = 4;
const LISTENING_CONTEXT = 5;

/** Скорость обычного и замедленного произношения. */
const SPEECH_RATE = 0.9;
const SLOW_SPEECH_RATE = 0.55;

/**
 * Решает, как показать вопрос текущей карточки.
 *
 * Вынесено отдельной функцией, потому что от этого зависит и разметка, и
 * подпись задания, и кнопка переключения. Так одну и ту же логику можно
 * проверить без браузера, а в renderCard не остаётся трёх связанных флагов.
 */
export function resolveQuestionMode(card, hasChoices) {
    // Диктант возможен, если есть запись или браузер умеет говорить.
    const isDictation = (card.exercise === LISTENING || card.exercise === LISTENING_CONTEXT) && !hasChoices;
    const speechAvailable = isDictation && (Boolean(card.audioUrl) || canSpeak());

    // У упражнения на слух на сервере уже есть русский перевод — он нужен
    // как запасной вопрос и для выбранного вручную текстового режима.
    const translationPrompt = card.promptLanguage === 'ru' && Boolean(card.prompt);
    const useTextPrompt = isDictation && translationPrompt
        && (getListeningMode() === 'translation' || !speechAvailable);
    const audioPrompt = isDictation && !useTextPrompt && speechAvailable;

    // Кнопка переключения показывается только там, где есть оба варианта:
    // и озвучка, и осмысленный русский перевод для текстового вопроса.
    const canSwitchPrompt = isDictation && speechAvailable && translationPrompt;

    return { isDictation, audioPrompt, canSwitchPrompt };
}

/**
 * Обработчики текущей сессии.
 *
 * Сессия живёт внутри страницы, которую роутер перерисовывает целиком, поэтому
 * подписки на document нужно снимать явно — иначе после ухода со страницы
 * клавиши продолжат управлять уже несуществующими карточками.
 */
let cleanups = [];

function listen(target, type, handler) {
    target.addEventListener(type, handler);
    cleanups.push(() => target.removeEventListener(type, handler));
}

export function stopSession() {
    for (const cleanup of cleanups) {
        cleanup();
    }

    cleanups = [];

    // Произношение обрывается вместе с сессией: иначе голос продолжает читать
    // слово, которого на экране уже нет.
    stopSpeaking();

    // Кнопка «назад» принадлежит Telegram, а не странице: если её не спрятать,
    // она останется висеть в заголовке после выхода из тренировки и будет
    // выглядеть как кнопка выхода из приложения.
    hideBackButton();

    // Признак «идёт сессия» нужен оформлению: на телефоне экран ответа
    // уплотняется, а заголовок страницы убирается — иначе карточка не
    // помещается в окно и до кнопки «Проверить» приходится пролистывать.
    document.body.classList.remove('session-active');
}

/**
 * Вопрос карточки.
 *
 * Упражнение на слух — единственное, где текст вопроса не показывается вовсе:
 * слово произносится. Перевод на экране был бы подсказкой, поэтому он остаётся
 * запасным вариантом:
 *   — для браузеров без синтеза речи;
 *   — для человека, который выбрал в настройках обычный перевод текстом.
 * В обоих случаях упражнение превращается в написание по переводу, и оценка
 * от этого не меняется: принимается всё то же английское слово или фраза.
 *
 * @param {object} card карточка с сервера
 * @param {boolean} audioPrompt нужно ли произносить вопрос
 */
function renderQuestion(card, audioPrompt) {
    if (!audioPrompt) {
        return `<p class="prompt${card.exercise === CONTEXT_CHOICE ? ' prompt--context' : ''}">${highlightCloze(card.prompt)}</p>`;
    }

    // Запись, если она когда-нибудь появится в словаре, важнее синтеза:
    // живой голос точнее любого синтезатора.
    const player = card.audioUrl
        ? `<audio controls autoplay src="${esc(card.audioUrl)}"></audio>`
        : `<div class="row">
               <button type="button" class="btn btn--primary" id="listen">
                   ${icon('play', 'icon--sm')} Прослушать
               </button>
               <button type="button" class="btn btn--ghost" id="listen-slow">Медленнее</button>
           </div>`;

    const cloze = card.exercise === LISTENING_CONTEXT && card.prompt
        ? `<p class="prompt prompt--context">${highlightCloze(card.prompt)}</p>`
        : '';

    return `${player}
            <p class="hint">${card.exercise === LISTENING_CONTEXT
                ? 'Прослушайте предложение и впишите пропущенное слово.'
                : 'Напишите то, что услышали.'}</p>
            ${cloze}`;
}

function highlightCloze(prompt) {
    return esc(prompt).replace(/_{3,}/g, '<span class="cloze-blank">___</span>');
}

/**
 * Запускает прохождение сессии в контейнере.
 *
 * @param {HTMLElement} container куда рисовать
 * @param {object} session ответ сервера с очередью карточек
 * @param {(reason: string) => void} onExit что делать после выхода или завершения
 */
export function runSession(container, session, onExit) {
    stopSession();

    document.body.classList.add('session-active');

    const run = {
        card: session.currentCard,
        nextCard: null,
        totalItems: session.totalItems,
        shownAt: 0,
        busy: false,
        answered: 0,
        correct: 0,
        requeued: 0,
        startedAt: Date.now()
    };

    if (!run.card) {
        renderFinished();
        return;
    }

    listen(document, 'keydown', (event) => {
        // В полях ввода и меню сочетания клавиш принадлежат элементу.
        // Enter/Space на сфокусированной кнопке должны нажать именно её,
        // а не перейти к следующей карточке через глобальный обработчик.
        if (event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }

        const target = event.target instanceof Element ? event.target : null;

        if (target?.closest('input, textarea, select, [contenteditable="true"]')) {
            return;
        }

        const nextButton = container.querySelector('#next');

        if (nextButton && (event.key === 'Enter' || event.key === ' ')) {
            // Кнопка «Дальше» и так получает фокус после ответа. Если человек
            // перевёл фокус на озвучку, звезду или другую кнопку, не перехватываем
            // его нажатие: иначе вместо прослушивания начиналась следующая карточка.
            if (target?.closest('button, a, summary, [role="button"]')) {
                return;
            }

            event.preventDefault();
            nextButton.click();
            return;
        }

        if (/^[1-9]$/.test(event.key)) {
            const choice = container.querySelectorAll('.choice')[Number(event.key) - 1];

            if (choice) {
                event.preventDefault();
                answer(choice.dataset.option);
            }
        }
    });

    renderCard();

    function renderCard() {
        const card = run.card;

        run.busy = false;
        run.shownAt = Date.now();

        const hasChoices = card.options && card.options.length > 0;
        const transcription = [card.ipaUk, card.ipaUs].filter(Boolean).join('   ');

        const { isDictation, audioPrompt, canSwitchPrompt } = resolveQuestionMode(card, hasChoices);

        // Без произношения задание на слух превращается в написание по переводу,
        // и подпись обязана это отражать: «напишите, что слышите», когда ничего
        // не слышно, читается как поломка.
        const label = audioPrompt
            ? exerciseLabel(card.exercise)
            : card.exercise === LISTENING_CONTEXT
                ? 'Вставьте слово в предложение'
            : isDictation
                ? 'Напишите по-английски'
                : exerciseLabel(card.exercise);

        container.innerHTML = `
            <div class="session-bar">
                <span class="pill">${icon('book', 'icon--sm')}карточка ${card.position} из ${run.totalItems}</span>
                ${card.kind === 1
                    ? `<span class="pill pill--new">NEW · ${esc(kindLabel(card.kind))}</span>`
                    : `<span class="pill">${esc(kindLabel(card.kind))}</span>`}
                <span class="spacer"></span>
                <button type="button" class="btn btn--ghost btn--sm" id="session-exit">
                    ${icon('close', 'icon--sm')} Прервать
                </button>
            </div>

            <div class="card-view">
                <div class="session-card__head">
                    <p class="prompt-label">${esc(label)}</p>
                    <div class="session-card__tools">
                        ${canSwitchPrompt ? `
                            <button type="button" class="prompt-switch" id="prompt-mode">
                                ${icon(audioPrompt ? 'book' : 'volume', 'icon--sm')}
                                ${audioPrompt ? 'Перевод текстом' : 'Включить озвучку'}
                            </button>` : ''}
                        ${starButton(card.wordId, isFavorite(card.wordId))}
                    </div>
                </div>

                ${renderQuestion(card, audioPrompt)}

                ${!audioPrompt && card.promptLanguage === 'en' && transcription
                    && card.exercise !== CONTEXT_CHOICE && card.exercise !== LISTENING_CONTEXT
                    ? `<p class="ipa">${esc(transcription)}</p>` : ''}

                ${hasChoices
                    ? `<div class="choices">
                           ${card.options.map((option, index) => `
                               <button type="button" class="choice" data-option="${esc(option)}">
                                   <span class="num">${index + 1}</span>${esc(option)}
                               </button>`).join('')}
                       </div>`
                    : `<form class="answer-row" id="answer-form">
                           <input id="answer" placeholder="Ваш ответ" autocomplete="off"
                                  autocapitalize="off" autocorrect="off" spellcheck="false">
                           <button type="submit" class="btn btn--primary" id="check">Проверить</button>
                       </form>
                       ${card.answerLength ? `<p class="hint">Подсказка: в ответе ${card.answerLength} символов.</p>` : ''}`}

                <div class="form-alert form-alert--error session-alert" id="session-alert" role="alert" hidden></div>

                <div class="row session-actions">
                    <button type="button" class="btn btn--ghost btn--sm" id="dont-know">
                        ${icon('bulb', 'icon--sm')} Не знаю — показать ответ
                    </button>
                </div>
            </div>

            <div id="result-slot" aria-live="polite" aria-atomic="true"></div>`;

        container.querySelector('#session-exit').addEventListener('click', exit);
        container.querySelector('#dont-know').addEventListener('click', () => answer(null, true));
        container.querySelector('[data-favorite]').addEventListener('click', (event) => {
            toggleStar(event.currentTarget, card.wordId);
        });

        container.querySelector('#prompt-mode')?.addEventListener('click', () => {
            const nextMode = audioPrompt ? 'translation' : 'audio';

            setListeningMode(nextMode);
            // Текущая карточка не меняется — перерисовывается только её вопрос.
            // Так выбор сразу виден, а следующая карточка откроется уже в нём.
            renderCard();
            toast(nextMode === 'translation'
                ? 'Показываем перевод текстом'
                : 'Вопрос снова озвучивается', 'ok');
        });

        // В мини-аппе своего заголовка нет, и выйти из тренировки можно только
        // прокруткой вверх. Кнопка «назад» у Telegram уже есть — она и
        // выполняет то же действие, что «Прервать».
        showBackButton(exit);

        if (audioPrompt && !card.audioUrl) {
            const say = (rate) => speak(card.spokenText, rate);

            container.querySelector('#listen').addEventListener('click', () => say(SPEECH_RATE));
            container.querySelector('#listen-slow').addEventListener('click', () => say(SLOW_SPEECH_RATE));

            // Первое произношение запускается сразу при показе карточки: иначе
            // непонятно, что вообще нужно делать, пока не догадаешься нажать
            // кнопку. Часть браузеров (iOS Safari) без жеста пользователя
            // произношение игнорирует — на этот случай кнопка и остаётся.
            say(SPEECH_RATE);
        }

        if (hasChoices) {
            container.querySelectorAll('.choice').forEach((button) => {
                button.addEventListener('click', () => answer(button.dataset.option));
            });
        } else {
            container.querySelector('#answer-form').addEventListener('submit', (event) => {
                event.preventDefault();
                answer(container.querySelector('#answer').value);
            });

            const input = container.querySelector('#answer');

            // Поле прокручивается в видимую часть экрана, когда получает фокус:
            // клавиатура закрывает нижнюю половину, и без этого человек печатает
            // «в никуда» — буквы набираются, а поля не видно. Задержка нужна,
            // чтобы прокрутка шла уже после того, как клавиатура выехала.
            input.addEventListener('focus', () => {
                setTimeout(() => input.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
            });

            input.focus();
        }

        // При выборе вариантов и озвучке фокус тоже должен попасть в элемент
        // задания, иначе после замены разметки он теряется и клавиатурному
        // пользователю приходится заново обходить всю страницу.
        if (hasChoices) {
            container.querySelector('.choice')?.focus({ preventScroll: true });
        } else if (audioPrompt && card.audioUrl) {
            container.querySelector('audio')?.focus({ preventScroll: true });
        } else if (audioPrompt) {
            container.querySelector('#listen')?.focus({ preventScroll: true });
        }
    }

    /** Отправляет ответ. `dontKnow` — «не знаю»: ответа нет, оценка «забыл». */
    async function answer(value, dontKnow = false) {
        if (run.busy) return;

        if (!dontKnow && (!value || !value.trim())) {
            toast('Введите ответ или нажмите «Не знаю».');
            return;
        }

        run.busy = true;
        clearSessionAlert();

        for (const id of ['#check', '#dont-know']) {
            const button = container.querySelector(id);
            if (button) button.disabled = true;
        }

        try {
            const result = await api('/api/study/review', {
                method: 'POST',
                body: {
                    itemId: run.card.itemId,
                    answer: dontKnow ? null : value,
                    // Явная оценка «забыл»: при «не знаю» человек не угадывает,
                    // а сразу смотрит ответ, и алгоритм должен узнать именно это.
                    rating: dontKnow ? 1 : null,
                    elapsedMs: Date.now() - run.shownAt
                }
            });

            run.nextCard = result.nextCard;

            // Возврат карточки в конец сессии удлиняет её: без поправки счётчик
            // «карточка N из M» на следующем шаге показал бы меньше, чем есть.
            if (result.requeued) run.totalItems += 1;

            renderResult(result);
        } catch (error) {
            // 409 означает, что карточка уже отвечена или сессия устарела:
            // продолжать по устаревшей очереди нельзя, возвращаемся к списку колод.
            if (error instanceof ApiError && error.status === 409) {
                toast(error.message, 'error');
                await exit();
                return;
            }

            run.busy = false;

            for (const id of ['#check', '#dont-know']) {
                const button = container.querySelector(id);
                if (button) button.disabled = false;
            }

            // Ошибка сети или сервера не должна исчезать через четыре секунды
            // вместе с toast: ответ остаётся в поле, а сообщение и повторная
            // попытка — прямо возле действий карточки.
            const alert = container.querySelector('#session-alert');

            if (alert) {
                alert.textContent = error.message;
                alert.hidden = false;
            }
        }
    }

    function clearSessionAlert() {
        const alert = container.querySelector('#session-alert');

        if (alert) {
            alert.textContent = '';
            alert.hidden = true;
        }
    }

    function renderResult(result) {
        run.answered++;

        if (result.isCorrect) {
            run.correct++;
        }

        if (result.requeued) {
            run.requeued++;
        }

        const transcription = [result.ipaUk, result.ipaUs].filter(Boolean).join('   ');
        const isLast = !run.nextCard;

        container.querySelector('#result-slot').innerHTML = `
            <div class="card-view" style="margin-top: 16px">
                <p class="verdict ${result.isCorrect ? 'verdict--ok' : 'verdict--no'}">
                    ${icon(result.isCorrect ? 'check' : 'close')}
                    ${result.isCorrect ? 'Верно' : 'Пока нет'}
                </p>

                <p class="answer-line">
                    ${esc(result.correctAnswer)}
                    ${transcription ? `<span class="ipa">${esc(transcription)}</span>` : ''}
                    ${canSpeak()
                        ? `<button type="button" class="btn btn--ghost btn--icon" id="say-answer"
                                   title="Прослушать" aria-label="Прослушать">
                               ${icon('play', 'icon--sm')}
                           </button>`
                        : ''}
                </p>

                ${result.isCorrect && result.matchedWithTypo
                    ? `<p class="hint">Ответ зачтён с опечаткой — сверьтесь с написанием выше.</p>`
                    : ''}

                ${result.examples?.length
                    ? `<ul class="examples">
                           ${result.examples.map((example) => `
                               <li>
                                   <span class="en">${esc(example.textEn)}</span>
                                   ${example.textRu ? `<span class="ru">${esc(example.textRu)}</span>` : ''}
                               </li>`).join('')}
                       </ul>`
                    : ''}

                <p class="schedule">
                    Следующее повторение ${esc(humanInterval(result.scheduledDays))}${result.requeued
                        ? ', и ещё раз в этой же сессии' : ''}.
                </p>

                <button type="button" class="btn btn--primary" id="next">
                    ${icon(isLast ? 'check' : 'play', 'icon--sm')}
                    ${isLast ? 'Завершить и посмотреть итоги' : 'Дальше'}
                </button>
            </div>`;

        container.querySelector('#next').addEventListener('click', proceed);
        container.querySelector('#next').focus();

        // Разбор — самое подходящее место, чтобы услышать слово ещё раз:
        // ответ уже показан, скрывать нечего, а связь «написание — звучание»
        // как раз и закрепляется повторением.
        container.querySelector('#say-answer')
            ?.addEventListener('click', () => speak(result.correctAnswer, SPEECH_RATE));
    }

    function proceed() {
        if (run.nextCard) {
            run.card = run.nextCard;
            run.nextCard = null;
            renderCard();
            return;
        }

        renderFinished();
    }

    async function toggleStar(button, wordId) {
        try {
            const value = await toggleFavorite(wordId);

            button.classList.toggle('is-on', value);
            button.setAttribute('aria-pressed', String(value));
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    async function exit() {
        try {
            await api('/api/study/session', { method: 'DELETE' });
        } catch {
            // Прерывание — не то действие, ради которого стоит показывать ошибку.
        }

        stopSession();
        onExit('exit');
    }

    function sessionResult() {
        const durationSeconds = Math.max(1, Math.round((Date.now() - run.startedAt) / 1000));
        const accuracy = run.answered ? Math.round(run.correct * 100 / run.answered) : 0;

        return {
            answered: run.answered,
            correct: run.correct,
            requeued: run.requeued,
            accuracy,
            durationSeconds
        };
    }

    function renderFinished() {
        stopSession();
        const stats = sessionResult();
        const feedback = stats.accuracy >= 80
            ? 'Хороший результат: большая часть слов вспомнилась сразу.'
            : stats.accuracy >= 50
                ? 'Больше половины ответов верные. Следующие повторения помогут закрепить остальное.'
                : 'Ошибки — нормальная часть тренировки. Слова вернутся позже и постепенно запомнятся.';

        container.innerHTML = `
            <section class="session-finish" role="status" aria-live="polite">
                <div class="empty__icon">${icon('check')}</div>
                <h2 id="finish-title" tabindex="-1">Тренировка завершена</h2>
                <p class="hint session-finish__lead">
                    Вы прошли все карточки очереди. Ответы уже сохранили следующий срок повторения.
                </p>

                <div class="stat-grid session-finish__stats">
                    <div class="stat"><b>${stats.answered}</b><span>ответов</span></div>
                    <div class="stat"><b>${stats.correct}</b><span>верно</span></div>
                    <div class="stat"><b>${stats.accuracy}%</b><span>точность</span></div>
                    <div class="stat"><b>${formatDuration(stats.durationSeconds)}</b><span>время</span></div>
                </div>

                <p class="session-finish__feedback">${feedback}</p>
                ${stats.requeued > 0
                    ? `<p class="hint">${stats.requeued} из этих карточек вернулись на повтор в этой же тренировке — так слова закрепляются лучше.</p>`
                    : ''}

                <button type="button" class="btn btn--primary" id="to-summary">Посмотреть общий прогресс</button>
            </section>`;

        container.querySelector('#finish-title').focus({ preventScroll: true });
        container.querySelector('#to-summary').addEventListener('click', () => onExit('finished', stats));
    }

    function formatDuration(totalSeconds) {
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;

        if (!minutes) {
            return `${seconds} с`;
        }

        return seconds ? `${minutes} мин ${seconds} с` : `${minutes} мин`;
    }
}
