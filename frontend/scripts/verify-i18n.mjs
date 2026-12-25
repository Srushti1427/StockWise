import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localesDir = path.resolve(__dirname, '../src/i18n/locales');

const en = JSON.parse(fs.readFileSync(path.join(localesDir, 'en.json'), 'utf8'));
const hi = JSON.parse(fs.readFileSync(path.join(localesDir, 'hi.json'), 'utf8'));
const mr = JSON.parse(fs.readFileSync(path.join(localesDir, 'mr.json'), 'utf8'));

function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (Array.isArray(v)) {
      keys.push({ key: fullKey, type: 'array', length: v.length });
    } else if (v && typeof v === 'object') {
      keys.push(...flattenKeys(v, fullKey));
    } else {
      keys.push({ key: fullKey, type: 'string', value: v });
    }
  }
  return keys;
}

function getByPath(obj, dotPath) {
  return dotPath.split('.').reduce((acc, part) => (acc ? acc[part] : undefined), obj);
}

const enKeys = flattenKeys(en);
let errors = 0;

for (const entry of enKeys) {
  for (const [langName, dict] of [
    ['hi', hi],
    ['mr', mr],
  ]) {
    const target = getByPath(dict, entry.key);
    if (target === undefined || target === null || target === '') {
      console.error(`[i18n] Missing or empty key in ${langName}.json: ${entry.key}`);
      errors += 1;
    } else if (entry.type === 'array' && (!Array.isArray(target) || target.length !== entry.length)) {
      console.error(`[i18n] Array length mismatch in ${langName}.json: ${entry.key}`);
      errors += 1;
    }
  }
}

if (errors > 0) {
  process.exit(1);
}

console.log(`[i18n] Verified ${enKeys.length} translation keys across en, hi, and mr with 0 missing keys.`);

