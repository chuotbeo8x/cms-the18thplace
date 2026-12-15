#!/usr/bin/env node
// Kiểm tra file ngôn ngữ trong src/locales: mọi ngôn ngữ phải có đúng các file và đúng bộ key
// như tiếng Việt (ngôn ngữ gốc), và không có chữ rỗng. Sai thì in lỗi và thoát với mã 1.
// Chạy: npm run check-i18n
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const BASE_LOCALE = 'vi';
export const DEFAULT_LOCALES_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/locales');

/**
 * Trả về mọi key lá của một object chữ, dạng "login.title".
 * @param {unknown} messages
 * @param {string} [prefix]
 * @returns {string[]}
 */
export function flattenMessageKeys(messages, prefix = '') {
  if (messages === null || typeof messages !== 'object' || Array.isArray(messages)) {
    return prefix ? [prefix] : [];
  }
  return Object.entries(messages).flatMap(([key, value]) =>
    flattenMessageKeys(value, prefix ? `${prefix}.${key}` : key),
  );
}

/**
 * Trả về các key có giá trị không phải chữ hoặc là chữ rỗng.
 * @param {unknown} messages
 * @param {string} [prefix]
 * @returns {string[]}
 */
export function findEmptyMessages(messages, prefix = '') {
  if (messages !== null && typeof messages === 'object' && !Array.isArray(messages)) {
    return Object.entries(messages).flatMap(([key, value]) =>
      findEmptyMessages(value, prefix ? `${prefix}.${key}` : key),
    );
  }
  return typeof messages === 'string' && messages.trim().length > 0 ? [] : [prefix];
}

/**
 * Trả về tập biến placeholder dạng `{name}` trong một chuỗi (trừ phần ICU thoát dấu nháy).
 * @param {string} text
 * @returns {string[]}
 */
export function extractPlaceholders(text) {
  const vars = new Set();
  const re = /\{([a-zA-Z0-9_]+)(?:,[^}]*)?\}/g;
  let match;
  while ((match = re.exec(text)) !== null) {
    vars.add(match[1]);
  }
  return [...vars].sort();
}

/**
 * So placeholder `{name}` giữa các key dùng chung ở hai bản dịch.
 * @param {unknown} base
 * @param {unknown} other
 * @returns {Array<{ key: string; baseVars: string[]; otherVars: string[] }>}
 */
export function comparePlaceholders(base, other) {
  const flattenPairs = (obj, prefix = '', out = {}) => {
    if (obj !== null && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const [k, v] of Object.entries(obj)) flattenPairs(v, prefix ? `${prefix}.${k}` : k, out);
    } else if (typeof obj === 'string' && prefix) {
      out[prefix] = obj;
    }
    return out;
  };
  const baseMap = flattenPairs(base);
  const otherMap = flattenPairs(other);
  const mismatches = [];
  for (const [key, baseText] of Object.entries(baseMap)) {
    if (!(key in otherMap)) continue;
    const baseVars = extractPlaceholders(baseText);
    const otherVars = extractPlaceholders(otherMap[key]);
    if (baseVars.join(',') !== otherVars.join(',')) {
      mismatches.push({ key, baseVars, otherVars });
    }
  }
  return mismatches.sort((a, b) => a.key.localeCompare(b.key));
}

/**
 * So một bản dịch với bản gốc: key nào thiếu, key nào thừa.
 * @param {unknown} base
 * @param {unknown} other
 * @returns {{ missing: string[]; extra: string[] }}
 */
export function compareMessageKeys(base, other) {
  const baseKeys = new Set(flattenMessageKeys(base));
  const otherKeys = new Set(flattenMessageKeys(other));
  return {
    missing: [...baseKeys].filter((key) => !otherKeys.has(key)).sort(),
    extra: [...otherKeys].filter((key) => !baseKeys.has(key)).sort(),
  };
}

/** @param {string} dir */
function listJsonFiles(dir) {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort();
}

/**
 * Kiểm tra cả thư mục ngôn ngữ. Trả về danh sách lỗi (rỗng nghĩa là ổn).
 * @param {string} [localesDir]
 * @returns {string[]}
 */
export function checkLocales(localesDir = DEFAULT_LOCALES_DIR) {
  const baseDir = path.join(localesDir, BASE_LOCALE);
  if (!existsSync(baseDir)) return [`Thiếu thư mục ngôn ngữ gốc: ${BASE_LOCALE}`];

  /** @param {string} locale @param {string} file */
  const readSafe = (locale, file) => {
    try {
      return { ok: true, data: JSON.parse(readFileSync(path.join(localesDir, locale, file), 'utf8')) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  };
  const locales = readdirSync(localesDir)
    .filter((name) => statSync(path.join(localesDir, name)).isDirectory())
    .sort();
  const baseFiles = listJsonFiles(baseDir);
  /** @type {string[]} */
  const problems = [];

  for (const locale of locales) {
    const files = listJsonFiles(path.join(localesDir, locale));
    for (const file of baseFiles.filter((name) => !files.includes(name))) {
      problems.push(`${locale}: thiếu file ${file}`);
    }
    for (const file of files.filter((name) => !baseFiles.includes(name))) {
      problems.push(`${locale}: thừa file ${file} (tiếng Việt không có)`);
    }
    for (const file of files.filter((name) => baseFiles.includes(name))) {
      const parsed = readSafe(locale, file);
      if (!parsed.ok) {
        problems.push(`${locale}/${file}: JSON không hợp lệ (${parsed.error})`);
        continue;
      }
      const messages = parsed.data;
      for (const key of findEmptyMessages(messages)) problems.push(`${locale}/${file}: chữ rỗng ở "${key}"`);
      if (locale === BASE_LOCALE) continue;
      const baseParsed = readSafe(BASE_LOCALE, file);
      if (!baseParsed.ok) continue;
      const { missing, extra } = compareMessageKeys(baseParsed.data, messages);
      for (const key of missing) problems.push(`${locale}/${file}: thiếu key "${key}"`);
      for (const key of extra) problems.push(`${locale}/${file}: thừa key "${key}"`);
      for (const m of comparePlaceholders(baseParsed.data, messages)) {
        problems.push(
          `${locale}/${file}: sai biến ở "${m.key}" (${BASE_LOCALE}: ${m.baseVars.join(', ') || 'none'}; ${locale}: ${m.otherVars.join(', ') || 'none'})`,
        );
      }
    }
  }
  return problems;
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  const problems = checkLocales();
  if (problems.length > 0) {
    console.error(`check-i18n: có ${problems.length} lỗi trong file ngôn ngữ:`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  console.log('check-i18n: các ngôn ngữ khớp nhau.');
}
