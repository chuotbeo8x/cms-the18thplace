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
  const read = (locale, file) => JSON.parse(readFileSync(path.join(localesDir, locale, file), 'utf8'));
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
      const messages = read(locale, file);
      for (const key of findEmptyMessages(messages)) problems.push(`${locale}/${file}: chữ rỗng ở "${key}"`);
      if (locale === BASE_LOCALE) continue;
      const { missing, extra } = compareMessageKeys(read(BASE_LOCALE, file), messages);
      for (const key of missing) problems.push(`${locale}/${file}: thiếu key "${key}"`);
      for (const key of extra) problems.push(`${locale}/${file}: thừa key "${key}"`);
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
