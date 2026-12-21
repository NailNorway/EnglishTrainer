// Публичные SEO-контракты: sitemap, уникальные title/description, отдельные
// уроки грамматики, редакционные блоки всех системных колод и UTM-ссылки.
// Скрипт не требует входа и ничего не меняет на сервере.
//
//   node scripts/seo-smoke.mjs --base-url http://localhost:5201
//   node scripts/seo-smoke.mjs --base-url https://englishtrainer.site

const args = process.argv.slice(2);
const valueOf = (name, fallback = '') => {
    const index = args.indexOf(name);
    return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const baseUrl = valueOf('--base-url', 'http://localhost:5201').replace(/\/+$/, '');
const grammarSlugs = ['to-be', 'present-simple', 'past-simple', 'questions', 'negatives'];
let passed = 0;
const failures = [];

function check(name, ok, detail = '') {
    if (ok) {
        passed++;
        console.log('  OK       ' + name);
    } else {
        failures.push(name);
        console.log('  FAIL     ' + name + (detail ? ' — ' + detail : ''));
    }
}

function decodeHtml(value) {
    return value
        .replaceAll('&amp;', '&')
        .replaceAll('&quot;', '"')
        .replaceAll('&#x27;', "'")
        .replaceAll('&#39;', "'")
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
}

async function request(path) {
    const response = await fetch(baseUrl + path, { redirect: 'manual' });
    return { status: response.status, text: await response.text() };
}

const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) ?? [];
const attr = (tag, name) => new RegExp(`\\b${name}="([^"]*)"`, 'i').exec(tag)?.[1] ?? '';
const meta = (html, name) => {
    const tag = tags(html, 'meta').find(item => attr(item, 'name') === name || attr(item, 'property') === name);
    return tag ? decodeHtml(attr(tag, 'content')) : '';
};
const title = html => decodeHtml(/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '').trim();
const canonical = html => attr(tags(html, 'link').find(tag => attr(tag, 'rel') === 'canonical') ?? '', 'href');
const h1Count = html => (html.match(/<h1\b/gi) ?? []).length;
const countDetails = (html, className) =>
    (html.match(new RegExp(`<details\\b[^>]*class="[^"]*\\b${className}\\b[^"]*"`, 'gi')) ?? []).length;
const countMistakes = html => (html.match(/<article\b[^>]*class="[^"]*editorial-mistake\b/gi) ?? []).length;

function graph(html) {
    const raw = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i.exec(html)?.[1];
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed?.['@graph']) ? parsed['@graph'] : [parsed];
    } catch {
        return null;
    }
}

const hasType = (nodes, type) => nodes?.some(node =>
    node?.['@type'] === type || (Array.isArray(node?.['@type']) && node['@type'].includes(type)));

console.log('Карта сайта и общие метаданные');
const sitemap = await request('/sitemap.xml');
check('sitemap.xml отдаётся', sitemap.status === 200, String(sitemap.status));
const sitemapLocs = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => decodeHtml(match[1]));
const sitemapPaths = sitemapLocs.map(loc => new URL(loc).pathname);
const origin = sitemapLocs.length ? new URL(sitemapLocs[0]).origin : 'https://englishtrainer.site';
const requiredPaths = [
    '/', '/decks', '/grammar', '/methodology',
    ...grammarSlugs.map(slug => `/grammar/${slug}`),
];
const deckPaths = sitemapPaths.filter(path => path.startsWith('/decks/'));
const allRequired = [...requiredPaths, ...deckPaths];

check('в sitemap есть все 5 уроков, методика и 21 колода',
    grammarSlugs.every(slug => sitemapPaths.includes(`/grammar/${slug}`))
        && sitemapPaths.includes('/methodology') && deckPaths.length === 21,
    `deck=${deckPaths.length}`);
check('в sitemap ровно 30 уникальных адресов', sitemapPaths.length === 30 && new Set(sitemapPaths).size === 30,
    `count=${sitemapPaths.length} unique=${new Set(sitemapPaths).size}`);
const sitemapBlocks = [...sitemap.text.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(match => match[1]);
const missingLastmod = sitemapBlocks.filter(block =>
    (block.includes('/grammar/') || block.includes('/decks/') || block.includes('/methodology'))
    && !block.includes('<lastmod>2026-12-21</lastmod>'));
check('у учебных страниц и колод есть lastmod', missingLastmod.length === 0, `${missingLastmod.length} без даты`);

const robots = await request('/robots.txt');
check('robots.txt указывает Sitemap', robots.status === 200
    && robots.text.includes(`Sitemap: ${origin}/sitemap.xml`));

const pages = new Map();
for (const path of allRequired) {
    const page = await request(path);
    pages.set(path, page);
}

console.log('Уникальность и технические метаданные');
const badStatus = allRequired.filter(path => pages.get(path).status !== 200);
check('все 30 публичных адресов открываются без входа', badStatus.length === 0, badStatus.join(', '));
const titles = allRequired.map(path => title(pages.get(path).text));
check('title заполнен и уникален на всех страницах', titles.every(Boolean) && new Set(titles).size === titles.length,
    `уникальных ${new Set(titles).size} из ${titles.length}`);
const descriptions = allRequired.map(path => meta(pages.get(path).text, 'description'));
check('description заполнен и уникален на всех страницах',
    descriptions.every(value => value.length >= 60) && new Set(descriptions).size === descriptions.length,
    `уникальных ${new Set(descriptions).size} из ${descriptions.length}`);
const badCanonical = allRequired.filter(path => canonical(pages.get(path).text) !== origin + path);
check('canonical на всех страницах ведёт на собственный адрес', badCanonical.length === 0, badCanonical.join(', '));
// Главная — статическая оболочка приложения: в ней спрятаны экраны входа,
// восстановления и приложения, поэтому h1 в исходнике несколько. Для
// серверных публичных страниц требование ровно одного h1 остаётся строгим.
const badH1 = allRequired.filter(path => path !== '/' && h1Count(pages.get(path).text) !== 1);
check('на каждой серверной публичной странице ровно один h1', badH1.length === 0, badH1.join(', '));
check('нигде не осталось необработанных шаблонов Razor',
    allRequired.every(path => !/\@Model\.|\@section\.|\@foreach\b/.test(pages.get(path).text)));

console.log('Хаб и пять отдельных уроков грамматики');
const hub = pages.get('/grammar').text;
check('хаб ссылается на все пять отдельных уроков',
    grammarSlugs.every(slug => hub.includes(`href="/grammar/${slug}"`)));
check('хаб больше не содержит старых якорей одной простыни',
    !grammarSlugs.some(slug => hub.includes(`href="#${slug}"`)));

const grammarProblems = [];
for (const slug of grammarSlugs) {
    const path = `/grammar/${slug}`;
    const html = pages.get(path).text;
    const nodes = graph(html);
    const problem = (message) => grammarProblems.push(`${slug}: ${message}`);
    if (!html.includes(`data-grammar="${slug}"`)) problem('нет data-grammar');
    if (meta(html, 'og:type') !== 'article') problem('og:type не article');
    if (!hasType(nodes, 'LearningResource')) problem('нет LearningResource');
    if (!hasType(nodes, 'BreadcrumbList')) problem('нет BreadcrumbList');
    if (!html.includes('Обновлено:') || !html.includes('Редактор:') || !html.includes('href="/methodology"')) problem('нет редакционных данных');
    if (countMistakes(html) < 3) problem('меньше 3 ошибок');
    if (countDetails(html, 'grammar-check') < 3) problem('меньше 3 упражнений');
    if (!html.includes('id="mistakes"') || !html.includes('id="practice"') || !html.includes('id="related"')) problem('нет структурных разделов');
    if ((html.match(/href="\/decks\/[a-z-]+"/g) ?? []).length < 2) problem('меньше 2 ссылок на колоды');
    if ((html.match(/href="\/grammar\/[a-z-]+"/g) ?? []).length < 2) problem('меньше 2 ссылок на другие уроки');
    if (!/t\.me\/share\/url\?url=[^"]*utm_source%3Dtelegram/.test(html)) problem('нет Telegram share с UTM');
    if (html.includes('src="/js/grammar-page.js"') === false) problem('нет озвучки примеров');
}
check('каждый урок имеет уникальную разметку, ошибки, упражнение, ссылки и автора',
    grammarProblems.length === 0, grammarProblems.join('; '));

const grammarTitles = grammarSlugs.map(slug => title(pages.get(`/grammar/${slug}`).text).toLocaleLowerCase('ru'));
check('заголовки пяти уроков различаются и содержат тему',
    new Set(grammarTitles).size === 5
        && grammarTitles[0].includes('to be')
        && grammarTitles[1].includes('present simple')
        && grammarTitles[2].includes('past simple')
        && grammarTitles[3].includes('вопрос')
        && grammarTitles[4].includes('отрицан'));

console.log('Страницы всех системных колод');
const deckProblems = [];
const deckOverviews = [];
for (const path of deckPaths) {
    const html = pages.get(path).text;
    const slug = path.split('/').pop();
    const problem = (message) => deckProblems.push(`${slug}: ${message}`);
    if (meta(html, 'og:type') !== 'article') problem('og:type не article');
    if (!hasType(graph(html), 'WebPage')) problem('нет WebPage');
    if (!html.includes('Обновлено:') || !html.includes('Редактор:') || !html.includes('href="/methodology"')) problem('нет редакционных данных');
    if (!html.includes('id="about"') || !html.includes('id="mistakes"') || !html.includes('id="practice"') || !html.includes('id="related"')) problem('нет разделов редакции');
    if (countMistakes(html) < 3) problem('меньше 3 ошибок');
    if (countDetails(html, 'grammar-check') < 3) problem('меньше 3 упражнений');
    if ((html.match(/href="\/decks\/[a-z-]+"/g) ?? []).length < 2) problem('нет ссылок на смежные колоды');
    if ((html.match(/href="\/grammar\/[a-z-]+"/g) ?? []).length < 1) problem('нет ссылки на грамматику');
    if (!/t\.me\/share\/url\?url=[^"]*utm_source%3Dtelegram/.test(html)) problem('нет Telegram share с UTM');
    const overview = /<section[^>]*id="about"[^>]*>([\s\S]*?)<\/section>/i.exec(html)?.[1]
        ?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() ?? '';
    if (overview.length < 300) problem('слишком короткий уникальный текст о колоде');
    deckOverviews.push(overview);
}
check('у всех 21 колоды есть уникальный обзор, ошибки, упражнение и перелинковка',
    deckProblems.length === 0, deckProblems.join('; '));
check('обзоры колод не повторяются', new Set(deckOverviews).size === deckPaths.length,
    `уникальных ${new Set(deckOverviews).size} из ${deckPaths.length}`);

console.log('Методика и редакция');
const methodology = pages.get('/methodology').text;
check('методика объясняет отбор слов, устройство упражнений и редакционную ответственность',
    methodology.includes('Как выбираются слова') && methodology.includes('Кто отвечает за содержание')
        && methodology.includes('Редакция EnglishTrainer') && hasType(graph(methodology), 'AboutPage'));
check('в подвале есть ссылка на методику', pages.get('/decks').text.includes('href="/methodology"'));

console.log('');
check('ошибок и непройденных проверок нет', failures.length === 0);

console.log(`SEO-проверок пройдено: ${passed}${failures.length ? `, провалено: ${failures.length}` : ''}`);
if (failures.length) process.exit(1);
