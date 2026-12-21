// Проверки этапа 2 на живом API: отзыв JWT, изоляция личных колод,
// конкурентный ответ на карточку, ссылка восстановления без query-токена
// и ограничители частоты. Запускать на тестовом стенде, не на production-данных.
//
//   node scripts/security-smoke.mjs --base-url http://localhost:5201
//   node scripts/security-smoke.mjs --base-url http://localhost:5201 --api-log api.log
//
// Второй аргумент нужен только для полного сценария восстановления пароля:
// в локальном режиме письмо с одноразовой ссылкой пишется в журнал API.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const valueOf = (name, fallback = '') => {
    const index = args.indexOf(name);
    return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const baseUrl = valueOf('--base-url', 'http://localhost:5201').replace(/\/+$/, '');
const apiLog = valueOf('--api-log');
const stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const password = 'Security-Audit-2026!';

let passed = 0;
const failures = [];

function readLogText() {
    const bytes = readFileSync(apiLog);
    // Windows PowerShell 5.1 (Tee-Object) пишет UTF-16LE с BOM; PowerShell 7
    // на Linux — UTF-8. Понимаем оба варианта, иначе поиск ссылки молча пуст.
    if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return bytes.subarray(2).toString('utf16le');
    }
    return bytes.toString('utf8').replace(/^\uFEFF/, '');
}

function check(name, condition, detail = '') {
    if (condition) {
        passed++;
        console.log(`  OK       ${name}`);
    } else {
        failures.push(name);
        console.log(`  FAIL     ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

async function request(path, { method = 'GET', token, body, anonymous = false } = {}) {
    const headers = {};
    if (!anonymous && token) {
        headers.Authorization = `Bearer ${token}`;
    }
    if (body !== undefined) {
        headers['Content-Type'] = 'application/json; charset=utf-8';
    }

    const response = await fetch(baseUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    const text = await response.text();
    let payload = null;
    try {
        payload = text ? JSON.parse(text) : null;
    } catch {
        payload = text;
    }

    return { status: response.status, payload, headers: response.headers };
}

async function register(role) {
    const email = `sec${stamp}${role}@example.com`;
    const response = await request('/api/auth/register', {
        method: 'POST',
        anonymous: true,
        body: { email, password, displayName: `Security ${role}`, timeZoneId: 'Europe/Moscow' }
    });
    if (response.status !== 200) {
        throw new Error(`Регистрация ${role} не удалась: ${response.status} ${JSON.stringify(response.payload)}`);
    }

    return { email, token: response.payload.accessToken };
}

async function login(loginName, loginPassword) {
    return request('/api/auth/login', {
        method: 'POST',
        anonymous: true,
        body: { login: loginName, password: loginPassword }
    });
}

async function waitForResetToken(previousCount) {
    for (let attempt = 0; attempt < 40; attempt++) {
        const log = readLogText();
        const links = [...log.matchAll(/\/reset#token=([A-Za-z0-9_%\-]+)/g)];
        if (links.length > previousCount) {
            return decodeURIComponent(links.at(-1)[1]);
        }
        await new Promise((done) => setTimeout(done, 100));
    }
    return '';
}

async function untilStatus(executor, expected, attempts = 24) {
    for (let attempt = 1; attempt <= attempts; attempt++) {
        const response = await executor(attempt);
        if (response.status === expected) {
            return response;
        }
    }
    return null;
}

console.log(`Проверка безопасности API: ${baseUrl}`);

// ── Экранирование пользовательского текста ───────────────────────────────────
const ui = await import(pathToFileURL(resolve(import.meta.dirname, '../EnglishTrainer.Api/wwwroot/js/ui.js')).href);
const escaped = ui.esc('"><img src=x onerror=alert(1)>&\'');
check('esc экранирует кавычки, угловые скобки и амперсанд',
    escaped === '&quot;&gt;&lt;img src=x onerror=alert(1)&gt;&amp;&#39;', escaped);

// ── Смена пароля отзывает ранее выданный JWT ────────────────────────────────
console.log('\nОтзыв токена после смены пароля');
const owner = await register('own');
const stranger = await register('str');
const racer = await register('rac');
const resetUser = await register('rst');

const passwordChanged = await request('/api/me/password', {
    method: 'PUT',
    token: owner.token,
    body: { currentPassword: password, newPassword: 'Security-Audit-New-2026!' }
});
check('пароль изменён', passwordChanged.status === 204, `код ${passwordChanged.status}`);

const oldTokenMe = await request('/api/me', { token: owner.token });
check('старый JWT после смены пароля отклонён как 401', oldTokenMe.status === 401, `код ${oldTokenMe.status}`);

const newLogin = await login(owner.email, 'Security-Audit-New-2026!');
check('вход с новым паролем выдаёт новый JWT', newLogin.status === 200 && newLogin.payload?.accessToken);
owner.token = newLogin.payload?.accessToken ?? '';
if (owner.token) {
    const newTokenMe = await request('/api/me', { token: owner.token });
    check('новый JWT работает', newTokenMe.status === 200, `код ${newTokenMe.status}`);
}

// ── Личная колода не читается чужим пользователем ───────────────────────────
console.log('\nДоступ к личной колоде');
const created = await request('/api/decks', {
    method: 'POST',
    token: owner.token,
    body: { title: `Private ${stamp}`, description: 'owner only' }
});
const deck = created.payload;
check('владелец создал личную колоду', created.status === 200 && deck?.slug && deck?.id);

const secretLemma = `secret${stamp}`;
const added = await request(`/api/decks/${deck.slug}/words`, {
    method: 'POST',
    token: owner.token,
    body: { word: { lemma: secretLemma, translation: 'личный перевод', partOfSpeech: 'noun' } }
});
check('владелец добавил слово', added.status === 200, `код ${added.status}`);

const foreignDeck = await request(`/api/decks/${deck.slug}`, { token: stranger.token });
check('чужая колода по slug отвечает 404', foreignDeck.status === 404, `код ${foreignDeck.status}`);
const foreignWords = await request(`/api/decks/${deck.slug}/words`, { token: stranger.token });
check('чужие слова колоды отвечают 404', foreignWords.status === 404, `код ${foreignWords.status}`);
const foreignSession = await request(`/api/study/session?deckId=${deck.id}`, { token: stranger.token });
check('сессия по чужому deckId отвечает 404', foreignSession.status === 404, `код ${foreignSession.status}`);
const publicPage = await request(`/decks/${deck.slug}`);
check('публичная страница личной колоды отвечает 404', publicPage.status === 404, `код ${publicPage.status}`);
const ownDeck = await request(`/api/decks/${deck.slug}`, { token: owner.token });
check('владелец по-прежнему видит колоду', ownDeck.status === 200 && ownDeck.payload?.title === deck.title);

// ── Два одновременных ответа на одну карточку ───────────────────────────────
console.log('\nКонкурентный ответ на одну карточку');
const session = await request('/api/study/session', { token: racer.token });
const card = session.payload?.currentCard;
check('сессия для гонки создана', session.status === 200 && card?.itemId, `код ${session.status}`);
let word = null;
if (card) {
    word = await request(`/api/words/${card.wordId}`, { token: racer.token });
}
if (card && word?.payload?.lemma) {
    const body = { itemId: card.itemId, answer: word.payload.lemma, elapsedMs: 1500 };
    const replies = await Promise.all([
        request('/api/study/review', { method: 'POST', token: racer.token, body }),
        request('/api/study/review', { method: 'POST', token: racer.token, body })
    ]);
    const statuses = replies.map((reply) => reply.status).sort((a, b) => a - b);
    check('один ответ принят, второй получил 409', statuses[0] === 200 && statuses[1] === 409,
        `статусы ${statuses.join(', ')}`);

    const summary = await request('/api/stats/summary', { token: racer.token });
    check('дневная статистика увеличилась ровно на один ответ',
        summary.status === 200 && summary.payload?.reviewedToday === 1,
        `reviewedToday=${summary.payload?.reviewedToday}`);
    const replay = await request('/api/study/review', { method: 'POST', token: racer.token, body });
    check('повторный ответ на ту же карточку отклонён как 409', replay.status === 409, `код ${replay.status}`);
} else {
    check('удалось получить слово для конкурентного ответа', false);
}

// ── Восстановление пароля ссылкой из журнала ────────────────────────────────
console.log('\nВосстановление пароля и отзыв токена');
if (!apiLog) {
    console.log('  ПРОПУЩЕНО Полный сценарий требует --api-log (локальный режим письма).');
} else {
    const logBefore = readLogText();
    const resetLinksBefore = [...logBefore.matchAll(/\/reset#token=([A-Za-z0-9_%\-]+)/g)].length;

    const forgot = await request('/api/auth/forgot-password', {
        method: 'POST',
        anonymous: true,
        body: { login: resetUser.email }
    });
    check('запрос ссылки восстановления принят', forgot.status === 204, `код ${forgot.status}`);

    const resetToken = await waitForResetToken(resetLinksBefore);
    check('в журнал записана ссылка с токеном во фрагменте #token=', resetToken.length >= 20);

    if (resetToken) {
        const reset = await request('/api/auth/reset-password', {
            method: 'POST',
            anonymous: true,
            body: { token: resetToken, newPassword: 'Security-Reset-New-2026!' }
        });
        check('ссылка из журнала восстанавливает пароль', reset.status === 204, `код ${reset.status}`);

        const oldResetToken = await request('/api/me', { token: resetUser.token });
        check('старый JWT отозван и после сброса пароля', oldResetToken.status === 401, `код ${oldResetToken.status}`);
        const resetLogin = await login(resetUser.email, 'Security-Reset-New-2026!');
        check('вход после сброса выдаёт новый JWT', resetLogin.status === 200 && resetLogin.payload?.accessToken);
    }
}

// ── Ограничители частоты ────────────────────────────────────────────────────
console.log('\nОграничения частоты запросов');

const loginLimited = await untilStatus(
    () => login(owner.email, 'Definitely-Wrong-Password-2026!'), 429);
check('подбор пароля упирается в 429', Boolean(loginLimited));
check('ответ 429 содержит Retry-After', Number(loginLimited?.headers.get('retry-after')) > 0,
    loginLimited?.headers.get('retry-after') ?? 'нет заголовка');

const forgotLimited = await untilStatus(
    (attempt) => request('/api/auth/forgot-password', {
        method: 'POST',
        anonymous: true,
        body: { login: `missing-${stamp}-${attempt}@example.com` }
    }), 429);
check('запросы восстановления упираются в 429', Boolean(forgotLimited));
check('429 восстановления содержит Retry-After', Number(forgotLimited?.headers.get('retry-after')) > 0,
    forgotLimited?.headers.get('retry-after') ?? 'нет заголовка');

const resetLimited = await untilStatus(
    () => request('/api/auth/reset-password', {
        method: 'POST',
        anonymous: true,
        body: { token: 'not-a-real-reset-token', newPassword: 'Security-Audit-2026!' }
    }), 429);
check('попытки сброса по поддельным токенам упираются в 429', Boolean(resetLimited));

const registerLimited = await untilStatus(
    () => request('/api/auth/register', {
        method: 'POST',
        anonymous: true,
        body: { email: owner.email, password, displayName: 'Duplicate', timeZoneId: 'Europe/Moscow' }
    }), 429);
check('массовая регистрация упирается в 429', Boolean(registerLimited));

console.log('');
if (failures.length === 0) {
    console.log(`Проверки безопасности пройдены: ${passed}`);
} else {
    console.log(`Пройдено: ${passed}, провалено: ${failures.length}`);
    for (const failure of failures) {
        console.log(`  - ${failure}`);
    }
    process.exitCode = 1;
}
