import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, LOCALES, MESSAGE_NAMESPACES } from '@/i18n/config';
import { checkLocales, compareMessageKeys, findEmptyMessages } from '../../scripts/check-i18n.mjs';

const LOCALES_DIR = path.resolve(__dirname, '../locales');

function makeLocalesDir(files: Record<string, Record<string, unknown>>): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'locales-'));
  for (const [file, content] of Object.entries(files)) {
    const [locale, name] = file.split('/');
    mkdirSync(path.join(dir, locale), { recursive: true });
    writeFileSync(path.join(dir, locale, name), JSON.stringify(content));
  }
  return dir;
}

describe('check-i18n', () => {
  it('báo key thiếu và key thừa', () => {
    expect(compareMessageKeys({ a: { b: 'x', c: 'y' } }, { a: { b: 'x' }, d: 'z' })).toEqual({
      missing: ['a.c'],
      extra: ['d'],
    });
  });

  it('báo chữ rỗng', () => {
    expect(findEmptyMessages({ a: { b: ' ', c: 'ok' } })).toEqual(['a.b']);
  });

  it('báo file thiếu, key thiếu và key thừa giữa các ngôn ngữ', () => {
    const dir = makeLocalesDir({
      'vi/common.json': { save: 'Lưu', cancel: 'Huỷ' },
      'vi/admin.json': { title: 'Quản trị' },
      'en/common.json': { save: 'Save', extra: 'Extra' },
    });
    expect(checkLocales(dir)).toEqual([
      'en: thiếu file admin.json',
      'en/common.json: thiếu key "cancel"',
      'en/common.json: thừa key "extra"',
    ]);
  });

  it('báo sai tên biến placeholder giữa hai ngôn ngữ', () => {
    const dir = makeLocalesDir({
      'vi/common.json': { hello: 'Xin chào {name}' },
      'en/common.json': { hello: 'Hello {user}' },
    });
    expect(checkLocales(dir)).toEqual(['en/common.json: sai biến ở "hello" (vi: name; en: user)']);
  });

  it('các file ngôn ngữ thật khớp nhau', () => {
    expect(checkLocales(LOCALES_DIR)).toEqual([]);
  });

  it('danh sách ngôn ngữ và nhóm chữ trong code khớp với thư mục', () => {
    expect(readdirSync(LOCALES_DIR).sort()).toEqual([...LOCALES].sort());
    expect(LOCALES).toContain(DEFAULT_LOCALE);
    const files = readdirSync(path.join(LOCALES_DIR, DEFAULT_LOCALE)).sort();
    expect(files).toEqual(MESSAGE_NAMESPACES.map((namespace) => `${namespace}.json`).sort());
  });
});
