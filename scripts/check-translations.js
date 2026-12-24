// Checks the translation files in src/assets/translations (or the folder given as the
// first argument):
// - sl.json has exactly en.json's keys;
// - each partial file (the languages only some pages have) holds a subset of
//   en.json's keys, and every value it has keeps the English value's {placeholders},
//   HTML tag names and link targets. Missing keys are fine: the site shows English;
// - except on the pages with a URL per language (src/seo/localizedPages.json): Google
//   indexes those, so each of their languages needs every key they show.
const fs = require('fs');
const path = require('path');

const dir = path.resolve(process.argv[2] || path.join(__dirname, '../src/assets/translations'));
const PARTIAL_LANGUAGES = ['es', 'fr', 'pt-BR', 'vi', 'zh-CN', 'zh-TW', 'pl', 'it', 'de', 'ja', 'th'];

const localizedPages = require('../src/seo/localizedPages.json');
// Slovenian has every key, so only the other languages' pages need this list
const localizedLanguages = new Set(Object.values(localizedPages).flat().filter(language => language !== 'sl'));
const LOCALIZED_GROUPS = ['GENERAL', 'HEADER', 'CONTACT', 'EXTENSION', 'CLAIMER', 'FREE_GAMES'];
// Not on those pages: other pages' text, and What's new, which only English and Slovenian show
const NOT_REQUIRED = /^(HEADER\.(role|stack|proof)|CONTACT\.(meta_\w+|success_test_app)|CLAIMER\.(whats_new\w*|new\d+|prev\d+))$/;
const REQUIRED_DONATE = /^DONATE\.(lead|github_preferred|monthly_\w+|paypal\w*|perks_title|tier\d\w*|sponsors_button|once_\w+|kofi|bitcoin\w*|cop\w+)$/;

function readJson(name) {
    return JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8'));
}

function getAllKeys(obj, prefix = '') {
    return Object.keys(obj).flatMap(key => {
        const value = obj[key];
        const fullPath = prefix ? `${prefix}.${key}` : key;
        if (typeof value === 'object' && value !== null) {
            return getAllKeys(value, fullPath);
        } else {
            return [fullPath];
        }
    });
}

const isObject = value => typeof value === 'object' && value !== null && !Array.isArray(value);
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

const sorted = values => [...values].sort();

// Lists, not sets: a dropped closing tag or a doubled {name} must fail the check
const placeholders = text => sorted(text.match(/\{[^{}\s]+\}/g) || []);
// Each tag as "name(attribute names)", closing tags as "/name()": an added attribute
// (target, onclick) or a missing </b> changes the list
const tagNames = text => sorted([...text.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g)].map(([, slash, name, attrs]) => {
    const attributeNames = sorted([...attrs.replace(/(["']).*?\1/g, '').matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=/g)].map(m => m[1].toLowerCase()));
    return `${slash}${name.toLowerCase()}(${attributeNames.join(' ')})`;
}));
const hrefs = text => sorted([...text.matchAll(/\bhref\s*=\s*(["'])(.*?)\1/g)].map(m => m[2]));

function compare(label, english, translated, extract) {
    const want = extract(english);
    const got = extract(translated);
    return want.join('\n') === got.join('\n')
        ? []
        : [`${label}: expected [${want.join(', ')}], found [${got.join(', ')}]`];
}

/** Problems in one partial file, as "GROUP.key: message" lines. */
function checkPartial(en, partial) {
    if (!isObject(partial)) {
        return ['the file must be a JSON object of groups'];
    }
    return Object.keys(partial).flatMap(group => {
        if (!has(en, group)) {
            return [`${group}: group not in en.json`];
        }
        if (!isObject(partial[group])) {
            return [`${group}: must be an object of keys`];
        }
        return Object.keys(partial[group]).flatMap(key => {
            const id = `${group}.${key}`;
            if (!has(en[group], key)) {
                return [`${id}: key not in en.json`];
            }
            const value = partial[group][key];
            if (typeof value !== 'string' || value.trim() === '') {
                return [`${id}: must be non-empty text (leave the key out to show English)`];
            }
            const english = en[group][key];
            return [
                ...compare(`${id} placeholders`, english, value, placeholders),
                ...compare(`${id} HTML tags`, english, value, tagNames),
                ...compare(`${id} link targets`, english, value, hrefs),
            ];
        });
    });
}

let failed = false;
const en = readJson('en');
const sl = readJson('sl');

const enKeys = getAllKeys(en);
const slKeys = getAllKeys(sl);

const missingInSl = enKeys.filter(key => !slKeys.includes(key));
const missingInEn = slKeys.filter(key => !enKeys.includes(key));

if (missingInSl.length > 0 || missingInEn.length > 0) {
    failed = true;
    console.error('❌ Translation key mismatch detected!');
    if (missingInSl.length > 0) {
        console.error('Missing in `sl.json`:');
        missingInSl.forEach(key => console.error(`  - ${key}`));
    }
    if (missingInEn.length > 0) {
        console.error('Missing in `en.json`:');
        missingInEn.forEach(key => console.error(`  - ${key}`));
    }
} else {
    console.log('✅ Translation files match.');
}

const requiredKeys = enKeys.filter(
    key => (LOCALIZED_GROUPS.includes(key.split('.')[0]) && !NOT_REQUIRED.test(key)) || REQUIRED_DONATE.test(key)
);

for (const language of PARTIAL_LANGUAGES) {
    let problems;
    try {
        const partial = readJson(language);
        problems = checkPartial(en, partial);
        if (localizedLanguages.has(language)) {
            const keys = new Set(getAllKeys(partial));
            problems.push(...requiredKeys.filter(key => !keys.has(key)).map(key => `${key}: missing, but the ${language} pages show it`));
        }
    } catch (error) {
        problems = [`cannot read: ${error.message}`];
    }
    if (problems.length > 0) {
        failed = true;
        console.error(`❌ ${language}.json:`);
        problems.forEach(problem => console.error(`  - ${problem}`));
    } else {
        const count = getAllKeys(readJson(language)).length;
        console.log(`✅ ${language}.json: ${count} of ${enKeys.length} keys translated, the rest show in English.`);
    }
}

if (failed) {
    process.exit(1);
}
