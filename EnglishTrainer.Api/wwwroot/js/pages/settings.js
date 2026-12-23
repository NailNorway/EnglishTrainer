/*
 * Настройки обучения: лимиты, цель, напоминание и часовой пояс.
 */

import { api } from '../api.js';
import { state } from '../state.js';
import { esc, icon, toast, setLoading } from '../ui.js';
import {
    canSpeak, getSpeechOptions, getListeningMode, getSelectedVoiceURI,
    setListeningMode, setSelectedVoice, speak
} from '../speech.js';

export async function render(container, context) {
    container.innerHTML = '<p class="hint">Загрузка…</p>';

    try {
        const profile = await api('/api/me');
        const settings = profile.settings;
        const speechAvailable = canSpeak();
        const listeningMode = getListeningMode();

        state.profile = profile;

        container.innerHTML = `
            <form id="settings-form">
                <div class="card">
                    <div class="section-title" style="margin: 0 0 16px">
                        ${icon('settings', 'icon--sm')} Обучение
                    </div>

                    <div class="form-grid">
                        <label class="field">
                            <span>Новых слов в день</span>
                            <input type="number" id="newWordsPerDay" min="0" max="100" value="${settings.newWordsPerDay}">
                        </label>

                        <label class="field">
                            <span>Карточек за сессию</span>
                            <input type="number" id="maxCardsPerSession" min="5" max="500" value="${settings.maxCardsPerSession}">
                        </label>

                        <label class="field">
                            <span>Дневная цель, ответов</span>
                            <input type="number" id="dailyGoal" min="1" max="1000" value="${settings.dailyGoal}">
                        </label>

                        <label class="field">
                            <span>Время напоминания</span>
                            <input type="time" id="reminderTime" value="${esc(String(settings.reminderTime).slice(0, 5))}">
                        </label>
                    </div>

                    <!-- Цель — не украшение: именно она решает, засчитается ли день
                         в серию. Без этой подписи связь между двумя экранами
                         («ответов сегодня» и «серия дней») приходится угадывать. -->
                    <p class="hint" style="margin-top: 12px">
                        День идёт в серию, когда ответов набралось не меньше дневной цели.
                        Цель можно менять когда угодно: сегодняшний день считается по новой,
                        прошлые — по той, что действовала тогда.
                    </p>

                    <div class="stack" style="margin-top: 18px">
                        <label class="toggle">
                            <input type="checkbox" id="dailyReminderEnabled" ${settings.dailyReminderEnabled ? 'checked' : ''}>
                            <span>Напоминать о занятиях</span>
                        </label>

                        <label class="toggle">
                            <input type="checkbox" id="showTranscriptionUpfront" ${settings.showTranscriptionUpfront ? 'checked' : ''}>
                            <span>Показывать транскрипцию сразу</span>
                        </label>
                    </div>

                    <p class="hint">
                        Лимит новых слов — защита от выгорания, а не ограничение: при 50 новых словах
                        в день через неделю накопится несколько сотен карточек к повторению.
                    </p>

                    <p class="hint">
                        ${state.user?.telegramLinked
                            ? 'Напоминание приходит в Telegram в выбранное время по вашему часовому поясу.'
                            : 'Напоминания отправляются в Telegram, а браузерные не работают при закрытой вкладке. '
                              + 'Привяжите Telegram в профиле — без него напоминать некуда.'}
                    </p>

                    <div class="row" style="margin-top: 18px">
                        <button type="submit" class="btn btn--primary">Сохранить</button>
                        <button type="button" class="btn btn--ghost" id="reset-settings">Вернуть значения</button>
                    </div>
                </div>
            </form>

            <div class="card speech-settings">
                <div class="section-title" style="margin: 0 0 16px">
                    ${icon('volume', 'icon--sm')} Озвучка и вопросы
                </div>

                <div class="form-grid">
                    <label class="field">
                        <span>Вопросы «на слух»</span>
                        <select id="listening-mode">
                            <option value="audio" ${listeningMode === 'audio' ? 'selected' : ''}>
                                Озвучивать слово или фразу
                            </option>
                            <option value="translation" ${listeningMode === 'translation' ? 'selected' : ''}>
                                Показывать перевод текстом
                            </option>
                        </select>
                    </label>

                    ${speechAvailable ? `
                        <label class="field">
                            <span>Голос озвучки</span>
                            <select id="speech-voice" ${getSpeechOptions().length === 0 ? 'disabled' : ''}>
                                ${voiceOptionsMarkup()}
                            </select>
                        </label>` : ''}
                </div>

                ${speechAvailable
                    ? `<div class="row speech-settings__actions">
                           <button type="button" class="btn btn--ghost" id="test-voice">
                               ${icon('play', 'icon--sm')} Проверить голос
                           </button>
                       </div>`
                    : `<p class="hint">Браузер не умеет синтезировать речь, поэтому вопросы
                           на слух показываются переводом текстом.</p>`}

                <p class="hint">
                    Если голос читает неразборчиво, выберите «Показывать перевод текстом»:
                    задание и проверка ответа останутся прежними. Переключить способ можно
                    и прямо в карточке. Выбор запоминается в этом браузере.
                </p>

                ${speechAvailable
                    ? `<p class="hint">
                           Системные голоса предоставляет браузер; сначала предлагаются
                           Natural/Neural и Google. Если внутри Telegram системных голосов нет
                           или остался только старый, выберите «Онлайн · …»: американский,
                           британский или другой английский акцент. Для онлайн-голоса нужен
                           интернет, а текст озвучки передаётся сервису Google Translate.
                           Кнопка «Проверить голос» произнесёт пример выбранным голосом.
                       </p>`
                    : ''}
            </div>

            <div class="card">
                <div class="section-title" style="margin: 0 0 16px">
                    ${icon('refresh', 'icon--sm')} Часовой пояс
                </div>

                <p class="hint" style="margin-bottom: 14px">
                    От пояса зависят дневная статистика, серия дней и время напоминания.
                    Сейчас на сервере: <b>${esc(profile.user.timeZoneId)}</b>.
                </p>

                <div class="row">
                    <select id="timezone" style="flex: 1; min-width: 220px"></select>
                    <button type="button" class="btn btn--primary" id="save-timezone">Сменить пояс</button>
                    <button type="button" class="btn btn--ghost" id="detect-timezone">Определить по браузеру</button>
                </div>
            </div>`;

        fillTimeZones(container.querySelector('#timezone'), profile.user.timeZoneId);
        bindSpeechSettings(container);

        container.querySelector('#settings-form').addEventListener('submit', (event) => saveSettings(event, container, context));
        container.querySelector('#reset-settings').addEventListener('click', () => render(container, context));
        container.querySelector('#save-timezone').addEventListener('click', () => saveTimeZone(container, context));
        container.querySelector('#detect-timezone').addEventListener('click', () => {
            container.querySelector('#timezone').value = Intl.DateTimeFormat().resolvedOptions().timeZone;
        });
    } catch (error) {
        toast(error.message, 'error');
        container.innerHTML = `<p class="hint">${esc(error.message)}</p>`;
    }
}

function bindSpeechSettings(container) {
    const modeSelect = container.querySelector('#listening-mode');

    modeSelect.addEventListener('change', () => {
        const mode = setListeningMode(modeSelect.value);

        toast(mode === 'translation'
            ? 'Вопросы на слух будут показываться переводом'
            : 'Вопросы на слух снова озвучиваются', 'ok');
    });

    const voiceSelect = container.querySelector('#speech-voice');
    const testButton = container.querySelector('#test-voice');

    if (!voiceSelect) {
        return;
    }

    const refreshVoices = () => {
        const options = getSpeechOptions();

        voiceSelect.disabled = options.length === 0;
        voiceSelect.innerHTML = voiceOptionsMarkup();

        if (testButton) {
            testButton.disabled = options.length === 0;
        }
    };

    refreshVoices();

    // Список голосов приходит асинхронно. Если к моменту открытия настроек
    // браузер его ещё не отдал, дождёмся события и заполним список.
    window.speechSynthesis?.addEventListener?.('voiceschanged', refreshVoices, { once: true });

    voiceSelect.addEventListener('change', () => {
        setSelectedVoice(voiceSelect.value);
        toast('Голос озвучки сохранён', 'ok');
    });

    testButton?.addEventListener('click', () => {
        speak('Hello! This is how your English voice sounds.');
    });
}

function voiceOptionsMarkup() {
    const options = getSpeechOptions();

    if (options.length === 0) {
        return '<option value="">Озвучка недоступна</option>';
    }

    const selected = getSelectedVoiceURI();
    const native = options.filter((voice) => voice.kind === 'native');
    const online = options.filter((voice) => voice.kind === 'online');
    const markup = (voice) => `
        <option value="${esc(voice.id)}" ${voice.id === selected ? 'selected' : ''}>
            ${esc(voice.label)}${voice.recommended ? ' · советуем' : ''}
        </option>`;

    return [
        native.length ? `<optgroup label="Голоса браузера">${native.map(markup).join('')}</optgroup>` : '',
        online.length ? `<optgroup label="Онлайн-голоса · нужен интернет">${online.map(markup).join('')}</optgroup>` : ''
    ].join('');
}

function fillTimeZones(select, current) {
    // Полный список поясов есть не во всех браузерах, поэтому он дополняется
    // текущим значением с сервера: иначе выбранный пояс нельзя было бы увидеть.
    const zones = typeof Intl.supportedValuesOf === 'function'
        ? Intl.supportedValuesOf('timeZone')
        : ['UTC', 'Europe/Moscow', 'Europe/Berlin', 'Europe/London', 'Asia/Almaty', 'Asia/Tbilisi', 'America/New_York'];

    const options = zones.includes(current) ? zones : [current, ...zones];

    select.innerHTML = options
        .map((zone) => `<option value="${esc(zone)}" ${zone === current ? 'selected' : ''}>${esc(zone)}</option>`)
        .join('');
}

async function saveSettings(event, container, context) {
    event.preventDefault();

    const body = {
        newWordsPerDay: Number(container.querySelector('#newWordsPerDay').value),
        maxCardsPerSession: Number(container.querySelector('#maxCardsPerSession').value),
        dailyGoal: Number(container.querySelector('#dailyGoal').value),
        dailyReminderEnabled: container.querySelector('#dailyReminderEnabled').checked,
        showTranscriptionUpfront: container.querySelector('#showTranscriptionUpfront').checked,
        // Секунды добавляются явно: тип time в разметке отдаёт только часы и минуты,
        // а сервер ожидает TimeOnly.
        reminderTime: `${container.querySelector('#reminderTime').value}:00`
    };

    setLoading(true);

    try {
        await api('/api/me/settings', { method: 'PUT', body });
        toast('Настройки сохранены', 'ok');
    } catch (error) {
        toast(error.message, 'error');
    } finally {
        setLoading(false);
    }
}

async function saveTimeZone(container, context) {
    const timeZoneId = container.querySelector('#timezone').value;

    setLoading(true);

    try {
        await api('/api/me/timezone', { method: 'PUT', body: { timeZoneId } });
        toast(`Часовой пояс: ${timeZoneId}`, 'ok');
        await render(container, context);
    } catch (error) {
        toast(error.message, 'error');
    } finally {
        setLoading(false);
    }
}
