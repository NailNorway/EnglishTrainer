/*
 * Озвучивание через Web Speech API.
 *
 * Бесплатно и без файлов: записей слов в словаре нет, а синтез речи есть
 * в браузере. Именно поэтому упражнение «на слух» вообще возможно без
 * добавления в проект хотя бы одного аудиофайла.
 *
 * Голоса сильно различаются по качеству даже в одном браузере. Раньше модуль
 * брал первый попавшийся английский голос, и слово мог произносить старый
 * роботизированный синтезатор. Теперь голоса ранжируются по естественности,
 * а человек может выбрать другой голос в настройках. Здесь же живёт выбор
 * способа показа вопроса «на слух»: озвучка или обычный перевод текстом.
 *
 * Настройки хранятся в localStorage: они зависят от голосов конкретного
 * браузера и устройства, а не от аккаунта, и должны работать без запроса.
 */

const synth = window.speechSynthesis ?? null;

const LISTENING_MODE_KEY = 'englishtrainer.listeningMode';
const VOICE_KEY = 'englishtrainer.speech.voice';

let initialized = false;

/**
 * Есть ли в браузере синтез речи.
 *
 * Даже если синтез недоступен, приложение не оставляет человека без задания:
 * вопрос на слух превращается в написание по переводу.
 */
export function canSpeak() {
    return Boolean(synth);
}

/**
 * Готовит синтез к работе.
 *
 * Список голосов браузер отдаёт асинхронно: первый вызов getVoices() часто
 * возвращает пустой массив, а через мгновение приходит voiceschanged. Поэтому
 * список не кешируется навсегда, а каждый раз берётся у браузера заново.
 */
export function initSpeech() {
    if (!synth || initialized) {
        return;
    }

    initialized = true;

    getEnglishVoices();
    synth.addEventListener?.('voiceschanged', () => {
        getEnglishVoices();
    });
}

/**
 * Способ показа вопроса «на слух».
 *
 * audio — озвучить текст и попросить написать услышанное;
 * translation — показать русский перевод и попросить написать английский.
 */
export function getListeningMode() {
    return readPreference(LISTENING_MODE_KEY) === 'translation' ? 'translation' : 'audio';
}

/** Сохраняет выбранный способ. Возвращает фактическое значение. */
export function setListeningMode(mode) {
    if (mode !== 'audio' && mode !== 'translation') {
        return getListeningMode();
    }

    writePreference(LISTENING_MODE_KEY, mode);
    return mode;
}

/**
 * Английские голоса браузера, сначала самые подходящие.
 *
 * Возвращаются исходные объекты SpeechSynthesisVoice: вызывающему коду нужны
 * voiceURI (стабильный идентификатор для сохранения выбора), name и lang.
 */
export function getEnglishVoices() {
    if (!synth?.getVoices) {
        return [];
    }

    return rankVoices((synth.getVoices() ?? []).filter(isEnglish));
}

/**
 * Идентификатор текущего голоса: выбранный человеком или лучший по качеству.
 *
 * Если сохранённого голоса больше нет в браузере (сменили устройство или
 * браузер убрал голос), возвращается лучший доступный, а не пустой выбор.
 */
export function getSelectedVoiceURI() {
    return chosenVoice()?.voiceURI ?? '';
}

/** Выбирает голос по voiceURI. Пустая строка возвращает автоматический выбор. */
export function setSelectedVoice(voiceURI) {
    if (voiceURI) {
        writePreference(VOICE_KEY, voiceURI);
    } else {
        removePreference(VOICE_KEY);
    }
}

/**
 * Произносит текст.
 *
 * @param {string} text что произнести
 * @param {number} rate скорость: 1 — обычная, меньше — медленнее
 * @returns {boolean} удалось ли запустить произношение
 */
export function speak(text, rate = 0.9) {
    if (!synth || !text) {
        return false;
    }

    // Предыдущее произношение отменяется: при быстром переходе между карточками
    // два голоса накладываются друг на друга, и разобрать слова невозможно.
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const voice = chosenVoice();

    utterance.lang = voice?.lang?.replace('_', '-') ?? 'en-US';
    utterance.rate = rate;

    if (voice) {
        utterance.voice = voice;
    }

    synth.speak(utterance);

    return true;
}

/** Прерывает произношение. Вызывается при уходе с карточки. */
export function stopSpeaking() {
    synth?.cancel();
}

function chosenVoice() {
    const voices = getEnglishVoices();

    if (voices.length === 0) {
        return null;
    }

    const saved = readPreference(VOICE_KEY);

    return voices.find((voice) => voice.voiceURI === saved) ?? voices[0];
}

/**
 * Ранжирование голосов.
 *
 * Neural/Natural-голоса и Google звучат заметно естественнее старых локальных
 * SAPI/eSpeak. Сначала идут именно они, затем остальные английские голоса.
 * Локальный голос получает небольшой плюс за предсказуемость, но не побеждает
 * только за то, что он локальный: именно это и было прежней проблемой.
 */
function rankVoices(voices) {
    return [...voices].sort((first, second) =>
        qualityScore(second) - qualityScore(first)
        || String(first.name ?? '').localeCompare(String(second.name ?? ''), 'en'));
}

function qualityScore(voice) {
    const name = `${voice.name ?? ''} ${voice.voiceURI ?? ''}`.toLowerCase();
    const lang = String(voice.lang ?? '').replace('_', '-').toLowerCase();

    let score = 0;

    // Современные нейросетевые голоса: Microsoft Natural/Neural, macOS Eloquence
    // Premium и аналогичные. Для пользователя это главный признак качества.
    if (/natural|neural/.test(name)) score += 100;
    if (/google/.test(name)) score += 80;

    // Хорошо знакомые естественные голоса платформ. Это лишь бонус к оценке:
    // человек всё равно может выбрать любой другой голос.
    if (/\b(samantha|alex|daniel|karen|moira|tessa|allison|ava|serena|zoe|stephanie|kate|tom|aria|guy|jenny|ryan|sonia|libby)\b/.test(name)) {
        score += 45;
    }

    if (lang === 'en-us') score += 15;
    else if (lang === 'en-gb') score += 12;
    else if (lang.startsWith('en')) score += 6;

    // Онлайн-голос может замолчать без сети, поэтому локальный получает
    // небольшой плюс — но только между голосами сопоставимого качества.
    if (voice.localService) score += 5;

    // Старые голоса Windows и «шутливые» голоса macOS: технически английские,
    // но для изучения произношения подходят плохо. Не запрещаем их, а опускаем
    // в списке ниже разборчивых вариантов.
    if (/microsoft (david|zira|mark|hazel|george|susan)/.test(name)) score -= 15;
    if (/espeak|festival|compact|novelty|bad news|good news|bahh|bells|boing|bubbles|cellos|wobble|organ|jester|superstar|zarvox|trinoids|whisper|grandma|grandpa|rocko|sandy|shelley|flo|eddy|reed/.test(name)) {
        score -= 120;
    }

    return score;
}

function isEnglish(voice) {
    return /^en([-_]|$)/i.test(voice.lang ?? '');
}

function readPreference(key) {
    try {
        return window.localStorage?.getItem(key) ?? '';
    } catch {
        // В приватном режиме и в WebView localStorage может быть недоступен.
        // Это не повод ломать озвучку: просто используются значения по умолчанию.
        return '';
    }
}

function writePreference(key, value) {
    try {
        window.localStorage?.setItem(key, value);
    } catch {
        // Выбор не сохранится между визитами, но продолжит действовать сейчас.
    }
}

function removePreference(key) {
    try {
        window.localStorage?.removeItem(key);
    } catch {
        // См. writePreference.
    }
}
