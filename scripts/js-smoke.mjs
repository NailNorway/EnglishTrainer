// Дымовой тест интерфейса: запускает настоящий app.js на заглушке DOM.
//
// Зачем: ошибка вида «вызвал переменную как функцию» валит весь запуск, но
// видна только в браузере. Headless-браузер в песочнице не стартует (Chrome
// не может создать свои внутренние каналы), поэтому здесь достаточно
// минимального DOM, чтобы выполнить boot() и роутер по-настоящему.
//
// Два режима:
//   node scripts/js-smoke.mjs            — гость: главная и форма восстановления
//   SMOKE_TOKEN=1 node scripts/js-smoke.mjs — вошедший: оболочка, меню, разделы
//
// Второй режим важен отдельно: у вошедшего пользователя другой путь запуска
// (loadShell → enterApp → route), и ошибка в нём не видна гостю.

import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const AUTHORIZED = process.env.SMOKE_TOKEN === '1';

// ── Заглушка DOM ─────────────────────────────────────────────────────────────

class El {
    constructor(id = '') {
        this.id = id;
        this.hidden = true;
        this.textContent = '';
        this.title = '';
        this.dataset = {};
        this.style = {};
        this.children = [];
        this._html = '';
        this.classList = {
            add() {}, remove() {}, toggle() {}, contains() { return false; }
        };
    }

    get innerHTML() { return this._html; }
    set innerHTML(value) { this._html = String(value); }

    addEventListener() {}
    removeEventListener() {}
    setAttribute() {}
    getAttribute() { return null; }
    removeAttribute() {}
    hasAttribute() { return false; }
    appendChild(child) { this.children.push(child); return child; }
    insertBefore(child) { this.children.push(child); return child; }
    removeChild() {}
    remove() {}
    focus() {}
    blur() {}
    closest() { return null; }
    querySelector() { return new El(); }
    querySelectorAll() { return []; }
    getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0 }; }
}

const elements = new Map();
const getElement = (id) => {
    if (!elements.has(id)) elements.set(id, new El(id));
    return elements.get(id);
};

const documentStub = {
    documentElement: new El('html'),
    body: new El('body'),
    title: '',
    scripts: [],
    getElementById: getElement,
    createElement: () => new El(),
    createTextNode: (text) => ({ textContent: text }),
    querySelector: () => new El(),
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; }
};

const locationStub = {
    // Вошедший пользователь проверяется не с корня: на «/» приложение по
    // задумке показывает главную с кнопками, а оболочка живёт на разделах.
    pathname: AUTHORIZED ? '/study' : '/',
    search: '',
    hash: '',
    href: AUTHORIZED ? 'http://127.0.0.1:5099/study' : 'http://127.0.0.1:5099/',
    origin: 'http://127.0.0.1:5099',
    assign() {},
    replace() {}
};

const syncFromUrl = (url) => {
    const parsed = new URL(url, locationStub.origin);
    locationStub.pathname = parsed.pathname;
    locationStub.search = parsed.search;
    locationStub.hash = parsed.hash;
    locationStub.href = parsed.href;
};

const historyStub = {
    entries: [],
    pushState(_state, _title, url) { syncFromUrl(url); this.entries.push(locationStub.pathname); },
    replaceState(_state, _title, url) { syncFromUrl(url); }
};

const storage = new Map();
if (AUTHORIZED) {
    storage.set('englishtrainer.token', 'smoke-test-token');
}

const localStorageStub = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
    clear: () => storage.clear()
};

// Ответы API: минимальные правдоподобные структуры, чтобы страницы не падали
// на первом же обращении к полю. Всё, что не перечислено, получает {}.
const responses = {
    '/api/me': {
        user: {
            id: 1, username: 'smoke', displayName: 'Smoke', publicId: '00000000-0000-0000-0000-000000000000',
            createdAt: '2026-01-01T00:00:00Z', hasAvatar: false
        },
        settings: { newWordsPerDay: 10, dailyGoal: 10, sessionSize: 8, reminderEnabled: false },
        summary: { learnedCards: 0, cardsInProgress: 0, dueNow: 0, reviewedToday: 0, dailyGoal: 10, currentStreak: 0, accuracyLast30Days: 0 }
    },
    '/api/favorites/ids': [],
    '/api/friends': { incoming: [], outgoing: [], accepted: [] },
    '/api/decks': [
        {
            id: 1, slug: 'starter-words', title: 'Первые слова', description: 'Первая колода',
            totalWords: 24, startedWords: 0, learnedWords: 0, isOwned: false
        }
    ],
    '/api/stats/summary': {
        learnedCards: 0, cardsInProgress: 0, dueNow: 0, reviewedToday: 0,
        dailyGoal: 10, currentStreak: 0, accuracyLast30Days: 0
    },
    '/api/study/session/active': null,
    '/api/achievements': { unlockedCount: 0, total: 0, nextGoal: null },
    '/api/stats/retention': {
        days: 90, fromUtc: '2026-09-22T00:00:00Z', reviewed: 100, kept: 82, accuracy: 0.82,
        again: 18, hard: 5, good: 70, easy: 7,
        byInterval: [{ key: 'new', reviewed: 30, kept: 27, accuracy: 0.9 }],
        byExercise: [{ exercise: 4, reviewed: 25, kept: 21, accuracy: 0.84 }],
        daily: [{ date: '2026-12-20', reviewed: 10, correct: 8, accuracy: 0.8 }]
    },
    '/api/stats/activity': {
        from: '2025-12-26', to: '2026-12-21',
        days: [
            { date: '2026-12-19', reviewedCount: 0, correctCount: 0, newWordsStarted: 0, accuracy: 0 },
            { date: '2026-12-20', reviewedCount: 10, correctCount: 8, newWordsStarted: 2, accuracy: 0.8 },
            { date: '2026-12-21', reviewedCount: 1, correctCount: 1, newWordsStarted: 0, accuracy: 1 }
        ],
        retention: []
    },
    '/api/version': { version: '1.4.0' }
};

const fetchStub = async (path) => {
    const key = String(path).split('?')[0];
    const payload = Object.hasOwn(responses, key) ? responses[key] : {};
    const text = JSON.stringify(payload);

    return {
        ok: true,
        status: 200,
        text: async () => text
    };
};

const listeners = new Map();

// Заглушка Web Speech API: проверяем выбор голоса и текстовый режим без
// настоящего браузера. Голоса нарочно идут от худшего к лучшему — модуль
// должен сам поставить Natural-голос первым.
const spoken = [];
const fakeVoices = [
    { name: 'Microsoft David - English (United States)', lang: 'en-US', voiceURI: 'david', localService: true },
    { name: 'Google US English', lang: 'en-US', voiceURI: 'google', localService: false },
    { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US', voiceURI: 'aria', localService: true },
    { name: 'Milena', lang: 'ru-RU', voiceURI: 'milena', localService: true }
];
const speechSynthesisStub = {
    getVoices: () => fakeVoices,
    cancel() {},
    speak(utterance) { spoken.push(utterance); },
    addEventListener() {}
};

globalThis.SpeechSynthesisUtterance = class {
    constructor(text) {
        this.text = text;
        this.lang = '';
        this.rate = 1;
        this.voice = null;
    }
};

const playedAudio = [];
class AudioStub {
    constructor(src) {
        this.src = src;
        this.playbackRate = 1;
        this.paused = true;
        this.audioListeners = new Map();
        playedAudio.push(this);
    }
    addEventListener(type, handler) {
        this.audioListeners.set(type, handler);
    }
    pause() { this.paused = true; }
    play() { this.paused = false; return Promise.resolve(); }
}

const windowStub = {
    addEventListener(type, handler) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(handler);
    },
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    location: locationStub,
    history: historyStub,
    localStorage: localStorageStub,
    document: documentStub,
    innerWidth: 1280,
    innerHeight: 800,
    scrollY: 0,
    scrollTo() {},
    Telegram: undefined,
    speechSynthesis: speechSynthesisStub,
    Audio: AudioStub,
    ym: undefined
};

windowStub.navigator = { language: 'ru-RU', userAgent: 'node-harness' };
windowStub.fetch = fetchStub;

Object.assign(globalThis, {
    window: windowStub,
    document: documentStub,
    location: locationStub,
    history: historyStub,
    localStorage: localStorageStub,
    matchMedia: windowStub.matchMedia,
    fetch: fetchStub
});

// navigator в Node 24 — геттер только для чтения, переопределяем явно.
Object.defineProperty(globalThis, 'navigator', {
    value: windowStub.navigator,
    configurable: true,
    writable: true
});

// CustomEvent нужен теме: она оповещает подписчиков о смене оформления.
globalThis.CustomEvent ??= class CustomEvent {
    constructor(type, options = {}) {
        this.type = type;
        this.detail = options.detail;
    }
};

// ── Запуск ───────────────────────────────────────────────────────────────────

const failures = [];
const check = (name, condition, detail = '') => {
    if (condition) {
        console.log(`  OK       ${name}`);
    } else {
        console.log(`  ПРОБЛЕМА ${name} ${detail}`);
        failures.push(name);
    }
};

const settle = () => new Promise((done) => setTimeout(done, 120));

const go = async (path) => {
    syncFromUrl(path);
    for (const handler of listeners.get('popstate') ?? []) {
        await handler();
    }
    await settle();
};

console.log(AUTHORIZED
    ? 'Режим: вошедший пользователь'
    : 'Режим: гость (без токена)');

let importError = null;
try {
    await import(pathToFileURL(resolve(ROOT, 'EnglishTrainer.Api/wwwroot/js/app.js')).href);
} catch (error) {
    importError = error;
}

await settle();

check('модуль загрузился без исключения', importError === null,
    importError ? `— ${importError.constructor.name}: ${importError.message}` : '');

const speech = await import(pathToFileURL(resolve(ROOT, 'EnglishTrainer.Api/wwwroot/js/speech.js')).href);

check('Natural-голос выбирается раньше старого локального',
    speech.getEnglishVoices()[0]?.voiceURI === 'aria',
    `первый голос: ${speech.getEnglishVoices()[0]?.name}`);
check('русский голос не попадает в английские', speech.getEnglishVoices().length === 3);

speech.setSelectedVoice('google');
check('выбранный голос сохраняется', speech.getSelectedVoiceURI() === 'google');
speech.speak('Hello!', 0.8);
const utterance = spoken.at(-1);
check('озвучка использует выбранный голос, язык и скорость',
    utterance?.voice?.voiceURI === 'google' && utterance.lang === 'en-US' && utterance.rate === 0.8);
check('в настройках доступны онлайн-голоса с разными английскими акцентами',
    speech.getSpeechOptions().filter((option) => option.kind === 'online').length === 6
    && speech.getSpeechOptions().some((option) => option.id === 'online:en-GB'));
speech.setSelectedVoice('online:en-GB');
speech.speak('Hello from the online voice!', 0.9);
const onlineAudio = playedAudio.at(-1);
const onlineUrl = new URL(onlineAudio?.src ?? 'https://invalid');
check('онлайн-озвучка выбирает британский голос и передаёт текст',
    speech.getSelectedVoiceURI() === 'online:en-GB'
    && onlineUrl.hostname === 'translate.google.com'
    && onlineUrl.searchParams.get('tl') === 'en-GB'
    && onlineUrl.searchParams.get('q') === 'Hello from the online voice!'
    && onlineAudio.playbackRate === 0.9);
check('длинный пример для онлайн-озвучки делится на короткие фрагменты',
    speech.splitForSpeech('one two three '.repeat(30), 80).every((chunk) => chunk.length <= 80)
    && speech.splitForSpeech('one two three '.repeat(30), 80).length > 1);
const nativeVoiceBackup = [...fakeVoices];
fakeVoices.length = 0;
speech.setSelectedVoice('');
check('без системных голосов Telegram получает онлайн-озвучку по умолчанию',
    speech.canSpeak()
    && speech.getSelectedVoiceURI() === 'online:en-US'
    && speech.getSpeechOptions().every((option) => option.kind === 'online'));
fakeVoices.push(...nativeVoiceBackup);
speech.setSelectedVoice('');

speech.setListeningMode('translation');
check('режим обычного перевода сохраняется', speech.getListeningMode() === 'translation');

const session = await import(pathToFileURL(resolve(ROOT, 'EnglishTrainer.Api/wwwroot/js/session.js')).href);
const studyModule = await import(pathToFileURL(resolve(ROOT, 'EnglishTrainer.Api/wwwroot/js/pages/study.js')).href);
const wordsModule = await import(pathToFileURL(resolve(ROOT, 'EnglishTrainer.Api/wwwroot/js/pages/words.js')).href);

const parsedImport = studyModule.parseWordImport([
    'слово; перевод; часть речи; пример; перевод примера',
    '# комментарий',
    'borrow; брать на время; глагол; Can I borrow it?; Можно взять?',
    'take\tсделать\tфраза',
    'broken-line',
    'weird; странно; неизвестная'
].join('\n'));
check('импорт понимает заголовок, ;, табуляцию и русские части речи',
    parsedImport.rows.length === 2
    && parsedImport.rows[0].partOfSpeech === 'verb'
    && parsedImport.rows[0].exampleRu === 'Можно взять?'
    && parsedImport.rows[1].partOfSpeech === 'phrase');
check('импорт отдельно сообщает о проблемных строках с номером',
    parsedImport.issues.length === 2
    && parsedImport.issues[0].line === 5
    && parsedImport.issues[1].line === 6);

const filterItems = [
    { word: { lemma: 'travel', partOfSpeech: 'verb', level: 2, translations: [{ text: 'путешествовать' }] }, intervalDays: 4, dueAtUtc: '2026-12-22T00:00:00Z' },
    { word: { lemma: 'journey', partOfSpeech: 'noun', level: 3, translations: [{ text: 'путешествие' }] }, intervalDays: 9, dueAtUtc: '2026-12-21T00:00:00Z' }
];
check('поиск по переводу и фильтр по части речи работают вместе',
    wordsModule.filterWordItems(filterItems, { query: 'путешеств', pos: 'noun' }).length === 1
    && wordsModule.filterWordItems(filterItems, { query: 'путешеств', pos: 'noun' })[0].word.lemma === 'journey');
check('сортировка слов по сроку и интервалу не смешивает направления',
    wordsModule.filterWordItems(filterItems, { sort: 'due' })[0].word.lemma === 'journey'
    && wordsModule.filterWordItems(filterItems, { sort: 'progress' })[0].word.lemma === 'journey');

const dictationCard = {
    exercise: 2, options: [], prompt: 'кот', promptLanguage: 'ru', audioUrl: null, spokenText: 'cat'
};
const translatedQuestion = session.resolveQuestionMode(dictationCard, false);
check('в текстовом режиме вопрос на слух показывается переводом',
    translatedQuestion.isDictation
    && translatedQuestion.audioPrompt === false
    && translatedQuestion.canSwitchPrompt === true);

speech.setListeningMode('audio');
const audioQuestion = session.resolveQuestionMode(dictationCard, false);
check('в аудиорежиме включается озвучка и доступно переключение',
    audioQuestion.isDictation
    && audioQuestion.audioPrompt === true
    && audioQuestion.canSwitchPrompt === true);
check('обычный ввод английского не превращается в диктант',
    session.resolveQuestionMode({ ...dictationCard, exercise: 1 }, false).audioPrompt === false);
const listeningContext = session.resolveQuestionMode({
    exercise: 5, prompt: 'I _____ here every day.', promptLanguage: 'en', options: []
}, false);
check('аудирование предложения остаётся диктантом без подмены вариантами',
    listeningContext.isDictation && listeningContext.audioPrompt && !listeningContext.canSwitchPrompt);

speech.setSelectedVoice('');

// Сетевые ошибки и 500 от прокси не должны показывать человеку «Failed to fetch»
// или английский заголовок ASP.NET. Проверяем общий клиент без реальной сети.
const apiModule = await import(pathToFileURL(resolve(ROOT, 'EnglishTrainer.Api/wwwroot/js/api.js')).href);
const realFetch = globalThis.fetch;
try {
    globalThis.fetch = async () => { throw new TypeError('fetch failed'); };
    let networkError = null;
    try { await apiModule.api('/api/network-smoke', { anonymous: true }); } catch (error) { networkError = error; }
    check('обрыв сети даёт понятное сообщение по-русски',
        networkError?.status === 0 && networkError.message.includes('Нет соединения с сервером'),
        networkError?.message);

    globalThis.fetch = async () => ({ ok: false, status: 503, text: async () => '<html>Bad gateway</html>' });
    let serverError = null;
    try { await apiModule.api('/api/server-smoke', { anonymous: true }); } catch (error) { serverError = error; }
    check('ошибка 5xx не показывает технический текст прокси',
        serverError?.status === 503 && serverError.message.includes('Сервер временно недоступен'),
        serverError?.message);
} finally {
    globalThis.fetch = realFetch;
}

if (!AUTHORIZED) {
    check('главная показана', getElement('screen-home').hidden === false,
        `hidden=${getElement('screen-home').hidden}`);
    check('оболочка скрыта', getElement('app').hidden === true);

    await go('/forgot');
    check('адрес /forgot открывает форму восстановления', getElement('screen-forgot').hidden === false,
        `hidden=${getElement('screen-forgot').hidden}`);
    check('главная при этом скрыта', getElement('screen-home').hidden === true);

    await go('/reset#token=smoke-token');
    check('ссылка /reset#token= открывает форму сброса',
        getElement('screen-reset').hidden === false && getElement('reset-submit').disabled === false,
        `screen=${getElement('screen-reset').hidden} submitDisabled=${getElement('reset-submit').disabled}`);

    await go('/reset?token=smoke-token');
    check('старая ссылка /reset?token= продолжает работать',
        getElement('screen-reset').hidden === false && getElement('reset-submit').disabled === false,
        `screen=${getElement('screen-reset').hidden} submitDisabled=${getElement('reset-submit').disabled}`);

    await go('/profile');
    check('переход на /profile без входа не падает', true);
} else {
    check('оболочка приложения показана', getElement('app').hidden === false,
        `hidden=${getElement('app').hidden}`);
    check('после входа открылась тренировка', locationStub.pathname === '/study',
        `path=${locationStub.pathname}`);
    check('заголовок раздела выставлен', getElement('page-title').textContent === 'Тренировка',
        `title=${getElement('page-title').textContent}`);
    check('меню нарисовано со ссылками-путями',
        String(getElement('nav').innerHTML).includes('href="/study"'),
        'ссылки /study в меню нет');
    check('активный раздел отмечен для экранного диктора',
        String(getElement('nav').innerHTML).includes('aria-current="page"'));
    const studyHtml = String(getElement('content').innerHTML);
    check('первый вход показывает один понятный следующий шаг',
        studyHtml.includes('first-run') && studyHtml.includes('Начать первые слова')
        && !studyHtml.includes('stat-grid'));
    check('на странице тренировки доступен экспорт и восстановление колод',
        studyHtml.includes('Экспорт и восстановление личных колод')
        && studyHtml.includes('id="export-decks"')
        && studyHtml.includes('id="import-decks"'));

    await go('/friends');
    check('/friends переключает раздел', getElement('page-title').textContent === 'Друзья',
        `title=${getElement('page-title').textContent}`);
    check('адрес остаётся /friends', locationStub.pathname === '/friends',
        `path=${locationStub.pathname}`);

    await go('/words/learned');
    check('/words/learned открывает слова', getElement('page-title').textContent === 'Слова',
        `title=${getElement('page-title').textContent}`);

    await go('/profile');
    check('/profile открывает профиль', getElement('page-title').textContent === 'Профиль',
        `title=${getElement('page-title').textContent}`);

    await go('/settings');
    check('/settings открывает настройки', getElement('page-title').textContent === 'Настройки',
        `title=${getElement('page-title').textContent}`);
    check('в настройках есть выбор голоса и текстового вопроса',
        String(getElement('content').innerHTML).includes('Озвучка и вопросы')
        && String(getElement('content').innerHTML).includes('Проверить голос')
        && String(getElement('content').innerHTML).includes('speech-voice'));
      check('Natural-голос предложен в настройках первым',
          String(getElement('content').innerHTML).indexOf('Microsoft Aria Online') >= 0
          && String(getElement('content').innerHTML).indexOf('Microsoft Aria Online') < String(getElement('content').innerHTML).indexOf('Microsoft David'));

      await go('/progress');
      const progressHtml = String(getElement('content').innerHTML);
      check('/progress показывает удержание по интервалам и упражнениям',
          progressHtml.includes('Удержание по дням')
          && progressHtml.includes('После какого интервала вспомнили')
          && progressHtml.includes('Слово в контексте')
          && progressHtml.includes('82%'));
      check('/progress показывает календарь активности с зелёными и серыми клетками',
          progressHtml.includes('Календарь активности')
          && progressHtml.includes('2</b>')
          && progressHtml.includes('activity-cell is-active')
          && progressHtml.includes('11'));

      await go('/');
    check('корень возвращает на главную', getElement('screen-home').hidden === false,
        `hidden=${getElement('screen-home').hidden}`);
    check('адрес при этом — /', locationStub.pathname === '/');
}

console.log('');
if (failures.length === 0) {
    console.log(`Интерфейс работает: ${AUTHORIZED ? 'путь вошедшего' : 'путь гостя'} пройден без ошибок.`);
} else {
    console.log(`Провалено проверок: ${failures.length}`);
    process.exitCode = 1;
}
