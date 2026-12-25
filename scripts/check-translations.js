// Checks the translation files in src/assets/translations (or the folder given as the
// first argument): every language has exactly en.json's keys, and every value keeps the
// English value's {placeholders}, HTML tag names and link targets.
const fs = require('fs');
const path = require('path');

const dir = path.resolve(process.argv[2] || path.join(__dirname, '../src/assets/translations'));
const { languages } = require('../src/seo/localizedPages.json');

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

/** Problems in one language's file, as "GROUP.key: message" lines. */
function checkFile(en, translated) {
    if (!isObject(translated)) {
        return ['the file must be a JSON object of groups'];
    }
    return Object.keys(translated).flatMap(group => {
        if (!has(en, group)) {
            return [`${group}: group not in en.json`];
        }
        if (!isObject(translated[group])) {
            return [`${group}: must be an object of keys`];
        }
        return Object.keys(translated[group]).flatMap(key => {
            const id = `${group}.${key}`;
            if (!has(en[group], key)) {
                return [`${id}: key not in en.json`];
            }
            const value = translated[group][key];
            if (typeof value !== 'string' || value.trim() === '') {
                return [`${id}: must be non-empty text`];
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
const enKeys = getAllKeys(en);

for (const language of languages) {
    let problems;
    try {
        const translated = readJson(language);
        const keys = new Set(getAllKeys(translated));
        problems = [
            ...checkFile(en, translated),
            ...enKeys.filter(key => !keys.has(key)).map(key => `${key}: missing`),
        ];
    } catch (error) {
        problems = [`cannot read: ${error.message}`];
    }
    if (problems.length > 0) {
        failed = true;
        console.error(`❌ ${language}.json:`);
        problems.forEach(problem => console.error(`  - ${problem}`));
    } else {
        console.log(`✅ ${language}.json: all ${enKeys.length} keys translated.`);
    }
}

if (failed) {
    process.exit(1);
}
