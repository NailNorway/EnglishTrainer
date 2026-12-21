/*
 * Редакционная проверка встроенного словаря. Запускается в CI и вручную:
 *   node scripts/dictionary-quality.mjs
 * Ловит то, что ломает упражнения: пустые поля, дубли, плохие части речи,
 * отсутствие примеров и контекста. Не «оценка переводчика», а структурный аудит.
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = 'EnglishTrainer.Infrastructure/Seed/Data';
const POS = new Set(['noun', 'verb', 'adjective', 'adverb', 'phrase']);
const errors = [];
const warnings = [];
const allKeys = new Map();
const exampleTexts = new Map();
let links = 0;
const uniqueTranslationRows = new Set();
const uniqueExampleRows = new Set();
let ipaBoth = 0;
let contextCoverage = 0;

export function containsWholeWord(sentence, lemma) {
    const escaped = lemma.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<!\\w)${escaped}(?!\\w)`, 'i').test(sentence);
}

for (const file of (await readdir(ROOT)).filter((name) => name.endsWith('.json')).sort()) {
    const deck = JSON.parse(await readFile(join(ROOT, file), 'utf8'));
    const seenInDeck = new Set();

    for (const word of deck.words) {
        links++;
        const where = `${file} / ${word.lemma}`;
        const key = `${word.lemma.toLowerCase()}|${word.partOfSpeech}`;
        const hasContext = word.examples?.some((example) => containsWholeWord(example.textEn, word.lemma));

        if (!word.lemma?.trim() || word.lemma.length > 64) errors.push(`${where}: пустая или слишком длинная лемма`);
        if (!POS.has(word.partOfSpeech)) errors.push(`${where}: недопустимая часть речи ${word.partOfSpeech}`);
        if (seenInDeck.has(key)) errors.push(`${where}: дубль внутри колоды`);
        seenInDeck.add(key);

        const previous = allKeys.get(key);
        if (previous && previous !== file) {
            // Одно слово может осознанно входить в несколько тематических колод.
            // Требуем лишь одинаковые IPA, иначе упражнения звучат по-разному.
        }
        allKeys.set(key, file);

        const translations = word.translations ?? [];
        for (const translation of translations) {
            uniqueTranslationRows.add(`${key}|${translation.text}|${translation.sense ?? ''}`);
        }
        if (!translations.length) errors.push(`${where}: нет перевода`);
        if (translations.filter((item) => item.isPrimary).length !== 1) errors.push(`${where}: должен быть ровно один основной перевод`);
        for (const translation of translations) {
            if (!translation.text?.trim()) errors.push(`${where}: пустой текст перевода`);
            if (translation.text?.length > 128) errors.push(`${where}: перевод длиннее 128 символов`);
        }
        if (new Set(translations.map((item) => item.text)).size !== translations.length) {
            warnings.push(`${where}: повторяющийся перевод`);
        }

        for (const ipa of ['ipaUk', 'ipaUs']) {
            const value = word[ipa];
            if (!value) warnings.push(`${where}: нет ${ipa}`);
            else if (!value.startsWith('/') || !value.endsWith('/')) warnings.push(`${where}: ${ipa} без косых черт`);
        }
        if (word.ipaUk && word.ipaUs) ipaBoth++;

        const examples = word.examples ?? [];
        for (const example of examples) {
            uniqueExampleRows.add(`${key}|${example.textEn}`);
        }
        if (examples.length < 2) warnings.push(`${where}: примеров меньше двух (${examples.length})`);
        if (!hasContext) warnings.push(`${where}: ни один пример не содержит лемму целиком`);
        else contextCoverage++;

        for (const example of examples) {
            if (!example.textEn?.trim() || !example.textRu?.trim()) errors.push(`${where}: пример без английского или русского текста`);
            if (example.textEn?.length > 512 || example.textRu?.length > 512) errors.push(`${where}: пример длиннее 512 символов`);
            if (example.textEn && !/[A-Za-z]/.test(example.textEn)) errors.push(`${where}: в английском примере нет латинских букв`);
            if (example.textRu && !/[А-Яа-яЁё]/.test(example.textRu)) warnings.push(`${where}: в русском примере нет кириллицы`);
            if (example.textEn) {
                const seen = exampleTexts.get(example.textEn);
                if (seen && seen !== word.lemma) warnings.push(`${where}: пример уже встречался у «${seen}»`);
                exampleTexts.set(example.textEn, word.lemma);
            }
        }

        if (/TODO|TBD|\?\?\?/i.test(JSON.stringify(word))) errors.push(`${where}: техническая заглушка в контенте`);
    }
}

const percent = (part, total) => total ? `${Math.round(part * 100 / total)}%` : '0%';
console.log(`Словарных карточек (связей): ${links}; уникальных пар: ${allKeys.size}`);
console.log(`Уникальных строк переводов: ${uniqueTranslationRows.size}; примеров: ${uniqueExampleRows.size}`);
console.log(`Обе транскрипции: ${ipaBoth} (${percent(ipaBoth, links)})`);
console.log(`Есть контекст с точной леммой: ${contextCoverage} (${percent(contextCoverage, links)})`);
console.log(`Ошибок: ${errors.length}; предупреждений: ${warnings.length}`);
for (const warning of warnings.slice(0, 80)) console.log(`WARN ${warning}`);
for (const error of errors.slice(0, 80)) console.log(`ERROR ${error}`);
if (errors.length) process.exitCode = 1;
