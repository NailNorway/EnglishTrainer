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
const ONLINE_PREFIX = 'online:';
const ONLINE_CHUNK_LENGTH = 180;

/**
 * Онлайн-голоса — запасной путь для WebView, где системный синтез отсутствует
 * или отдаёт только старый голос без возможности выбора. Используется тот же
 * публичный голосовой поток, с разными английскими акцентами.
 */
const ONLINE_VOICES = [
    { code: 'en-US', name: 'Американский' },
    { code: 'en-GB', name: 'Британский' },
    { code: 'en-AU', name: 'Австралийский' },
    { code: 'en-IN', name: 'Индийский' },
    { code: 'en-CA', name: 'Канадский' },
    { code: 'en-NZ', name: 'Новозеландский' }
];

let initialized = false;
let activeAudio = null;
let speechRun = 0;

/**
 * Есть ли в браузере синтез речи.
 *
 * Даже если синтез недоступен, приложение не оставляет человека без задания:
 * вопрос на слух превращается в написание по переводу.
 */
export function canSpeak() {
    return Boolean(synth) || onlineAvailable();
}

function onlineAvailable() {
    return typeof window !== 'undefined' && typeof window.Audio === 'function';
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
 * Все варианты для списка озвучки: системные голоса браузера и онлайн-акценты.
 * Онлайн-варианты доступны и тогда, когда WebView вообще не отдал голоса.
 */
export function getSpeechOptions() {
    const native = getEnglishVoices().map((voice, index) => ({
        id: voice.voiceURI,
        kind: 'native',
        name: voice.name,
        lang: voice.lang,
        label: `${voice.name} — ${voiceLanguageName(voice.lang)}`,
        recommended: index === 0 && qualityScore(voice) >= 45,
        voice
    }));

    if (!onlineAvailable()) {
        return native;
    }

    const bestNative = native.find((voice) => voice.recommended);
    const online = ONLINE_VOICES.map((voice) => ({
        id: `${ONLINE_PREFIX}${voice.code}`,
        kind: 'online',
        name: `Онлайн · ${voice.name}`,
        lang: voice.code,
        label: `Онлайн · ${voice.name}`,
        recommended: !bestNative && voice.code === 'en-US'
    }));

    return [...native, ...online];
}

/** Есть ли системные английские голоса в этом окне. Нужно для подсказки в настройках. */
export function hasNativeEnglishVoices() {
    return getEnglishVoices().length > 0;
}

/**
 * Идентификатор текущего голоса: выбранный человеком или лучший по качеству.
 *
 * Если сохранённого голоса больше нет в браузере (сменили устройство или
 * браузер убрал голос), возвращается лучший доступный, а не пустой выбор.
 */
export function getSelectedVoiceURI() {
    return chosenSpeechOption()?.id ?? '';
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
    if (!text) {
        return false;
    }

    const option = chosenSpeechOption();

    if (option?.kind === 'online') {
        return speakOnline(text, rate, option);
    }

    return speakNative(text, rate, option?.voice ?? null);
}

function speakNative(text, rate, voice) {
    if (!synth) {
        return false;
    }

    stopAudio();
    // Предыдущее произношение отменяется: при быстром переходе между карточками
    // два голоса накладываются друг на друга, и разобрать слова невозможно.
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = voice?.lang?.replace('_', '-') ?? 'en-US';
    utterance.rate = rate;

    if (voice) {
        utterance.voice = voice;
    }

    synth.speak(utterance);

    return true;
}

/**
 * Произносит выбранным онлайн-голосом. Длинный пример режется на фразы до
 * 180 символов: так ссылка остаётся короткой и не упирается в лимит сервиса.
 * Если сеть или автозапуск не сработали, возвращаемся к системному голосу.
 */
function speakOnline(text, rate, option) {
    if (!onlineAvailable()) {
        return speakNative(text, rate, null);
    }

    const chunks = splitForSpeech(text);

    if (chunks.length === 0) {
        return false;
    }

    stopAudio();
    synth?.cancel();
    const run = speechRun;
    let index = 0;

    const playNext = () => {
        if (run !== speechRun) return;

        const audio = new window.Audio(onlineSpeechUrl(chunks[index], option.lang));
        const currentIndex = index++;
        activeAudio = audio;

        audio.addEventListener('ended', () => {
            if (run !== speechRun) return;
            if (index < chunks.length) {
                playNext();
            } else {
                activeAudio = null;
            }
        }, { once: true });

        audio.addEventListener('error', () => {
            if (run === speechRun && activeAudio === audio) {
                activeAudio = null;
                speakNative(text, rate, null);
            }
        }, { once: true });

        audio.playbackRate = Math.min(1.2, Math.max(0.5, rate));
        const playback = audio.play?.();

        if (playback?.catch) {
            playback.catch(() => {
                // Autoplay-политика или сеть: не оставляем человека без звука.
                if (run === speechRun && activeAudio === audio && currentIndex === 0) {
                    activeAudio = null;
                    speakNative(text, rate, null);
                }
            });
        }
    };

    playNext();
    return true;
}

/** Разбивает текст по границам слов; пустые хвосты не отправляет. */
export function splitForSpeech(text, limit = ONLINE_CHUNK_LENGTH) {
    const normalized = String(text ?? '').replace(/\s+/g, ' ').trim();

    if (!normalized) return [];
    if (normalized.length <= limit) return [normalized];

    const chunks = [];
    let rest = normalized;

    while (rest.length > limit) {
        let cut = rest.lastIndexOf(' ', limit);
        if (cut < Math.floor(limit / 2)) cut = limit;
        chunks.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
    }

    if (rest) chunks.push(rest);
    return chunks.filter(Boolean);
}

function onlineSpeechUrl(text, lang) {
    const query = new URLSearchParams({
        ie: 'UTF-8',
        client: 'tw-ob',
        q: text,
        tl: lang,
        total: '1',
        idx: '0',
        textlen: String(text.length)
    });

    return `https://translate.google.com/translate_tts?${query}`;
}

/** Прерывает произношение. Вызывается при уходе с карточки. */
export function stopSpeaking() {
    speechRun++;
    stopAudio();
    synth?.cancel();
}

function stopAudio() {
    if (activeAudio) {
        activeAudio.pause?.();
        activeAudio = null;
    }
}

function chosenSpeechOption() {
    const saved = readPreference(VOICE_KEY);
    const options = getSpeechOptions();

    if (saved) {
        const remembered = options.find((option) => option.id === saved);
        if (remembered) return remembered;
    }

    const bestNative = options.find((option) => option.kind === 'native' && option.recommended);
    if (bestNative) return bestNative;

    // В Telegram WebView системный список часто пуст или содержит один старый
    // голос. Тогда по умолчанию выбираем онлайн-акцент, а не плохой звук.
    return options.find((option) => option.kind === 'online' && option.lang === 'en-US')
        ?? options.find((option) => option.kind === 'native')
        ?? options[0]
        ?? null;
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

function voiceLanguageName(lang) {
    const normalized = String(lang ?? '').replace('_', '-').toLowerCase();

    if (normalized === 'en-us') return 'американский';
    if (normalized === 'en-gb') return 'британский';
    if (normalized === 'en-au') return 'австралийский';
    if (normalized === 'en-ca') return 'канадский';
    if (normalized === 'en-ie') return 'ирландский';
    if (normalized === 'en-in') return 'индийский';
    if (normalized === 'en-nz') return 'новозеландский';

    return normalized || 'английский';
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
