import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUT as putAdminTheme } from '@/app/api/admin/theme/route';
import { contactChannelFromHref } from '@/lib/analytics';
import { ADMIN_SESSION_COOKIE, createSessionToken } from '@/lib/auth';
import { getCmsState, getStudioWorkspaceData, publishStudioConfig } from '@/lib/cms-store';
import {
  contactHref,
  DEFAULT_QUICK_CONTACT,
  internationalDigits,
  isWithinReplyHours,
  normalizePhone,
  parseMessengerPage,
  parseZaloOaUrl,
  replyHourNow,
  resolveQuickContact,
  sanitizeQuickContact,
} from '@/lib/quick-contact';
import { designFromSite } from '@/lib/theme-versions';
import type { QuickContactSettings } from '@/lib/types';

let tempDir: string;
let prevDataFile: string | undefined;

beforeAll(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-quick-contact-'));
  prevDataFile = process.env.CMS_DATA_FILE;
  process.env.CMS_DATA_FILE = path.join(tempDir, 'cms-store.json');
});

afterAll(async () => {
  if (prevDataFile === undefined) delete process.env.CMS_DATA_FILE;
  else process.env.CMS_DATA_FILE = prevDataFile;
  await fs.rm(tempDir, { recursive: true, force: true });
});

function settings(overrides: Partial<QuickContactSettings> = {}): QuickContactSettings {
  return { ...DEFAULT_QUICK_CONTACT, channels: { ...DEFAULT_QUICK_CONTACT.channels }, enabled: true, ...overrides };
}

describe('Đọc số điện thoại, trang Facebook, Zalo OA', () => {
  it('số Việt Nam viết gọn về dạng 0…, số nước ngoài giữ dấu +', () => {
    expect(normalizePhone('0912 345 678')).toBe('0912345678');
    expect(normalizePhone('0912.345.678')).toBe('0912345678');
    expect(normalizePhone('+84 912 345 678')).toBe('0912345678');
    expect(normalizePhone('84912345678')).toBe('0912345678');
    expect(normalizePhone('+65 9123 4567')).toBe('+6591234567');
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('0912abc678')).toBeNull();
    expect(internationalDigits('0912345678')).toBe('84912345678');
    expect(internationalDigits('+6591234567')).toBe('6591234567');
  });

  it('nhận nhiều cách viết trang Facebook', () => {
    expect(parseMessengerPage('https://www.facebook.com/the18thplace/')).toBe('the18thplace');
    expect(parseMessengerPage('facebook.com/the18thplace?ref=bookmarks')).toBe('the18thplace');
    expect(parseMessengerPage('m.me/the18thplace')).toBe('the18thplace');
    expect(parseMessengerPage('the18thplace')).toBe('the18thplace');
    expect(parseMessengerPage('https://facebook.com/profile.php?id=100012345678')).toBe('100012345678');
    expect(parseMessengerPage('https://evil.example.com/the18thplace')).toBe('');
    expect(parseMessengerPage('javascript:alert(1)')).toBe('');
  });

  it('chỉ nhận đường dẫn Zalo OA của zalo.me', () => {
    expect(parseZaloOaUrl('https://zalo.me/1234567890123')).toBe('https://zalo.me/1234567890123');
    expect(parseZaloOaUrl('zalo.me/1234567890123')).toBe('https://zalo.me/1234567890123');
    expect(parseZaloOaUrl('https://zalo.me.example.com/123456')).toBe('');
  });

  it('làm sạch cài đặt: ô sai để trống, giờ ngoài 0 đến 24 về mặc định, câu chào tối đa 120 chữ', () => {
    const clean = sanitizeQuickContact({
      enabled: true,
      channels: { zalo: false, whatsapp: true, bogus: true },
      zaloPhone: 'abc',
      callPhone: '0912 345 678',
      messengerPage: 'https://facebook.com/the18thplace',
      replyFrom: 30,
      replyTo: 20,
      greeting: 'x'.repeat(200),
    });
    expect(clean.channels).toEqual({ zalo: false, phone: true, messenger: true, whatsapp: true });
    expect(clean.zaloPhone).toBe('');
    expect(clean.callPhone).toBe('0912345678');
    expect(clean.messengerPage).toBe('the18thplace');
    expect(clean.replyFrom).toBe(7);
    expect(clean.replyTo).toBe(20);
    expect(clean.greeting).toHaveLength(120);
    expect(sanitizeQuickContact(undefined)).toEqual(DEFAULT_QUICK_CONTACT);
  });
});

describe('Kênh khách thấy trên web', () => {
  it('nút tắt hoặc chưa cài thì không hiện', () => {
    expect(resolveQuickContact({ contactPhone: '0912345678' })).toBeNull();
    expect(resolveQuickContact({ contactPhone: '0912345678', quickContact: settings({ enabled: false }) })).toBeNull();
  });

  it('mặc định Zalo và Gọi điện lấy số ở phần Liên hệ, Messenger cần trang Facebook, WhatsApp tắt', () => {
    const resolved = resolveQuickContact({ contactPhone: '0912 345 678', quickContact: settings() });
    expect(resolved?.links.map((link) => link.channel)).toEqual(['zalo', 'phone']);
    expect(resolved?.links[0].href).toBe('https://zalo.me/0912345678');
    expect(resolved?.links[1]).toMatchObject({ href: 'tel:0912345678', number: '0912345678' });
  });

  it('Zalo OA thay cho số Zalo; Messenger và WhatsApp gắn sẵn câu hỏi', () => {
    const resolved = resolveQuickContact({
      contactPhone: '',
      quickContact: settings({
        channels: { zalo: true, phone: true, messenger: true, whatsapp: true },
        zaloOaUrl: 'https://zalo.me/1234567890123',
        messengerPage: 'the18thplace',
        whatsappPhone: '0912345678',
      }),
    });
    const byChannel = Object.fromEntries(resolved!.links.map((link) => [link.channel, link]));
    expect(Object.keys(byChannel)).toEqual(['zalo', 'messenger', 'whatsapp']);
    expect(byChannel.zalo.href).toBe('https://zalo.me/1234567890123');
    const question = 'Chào bạn, mình muốn hỏi phòng Deluxe ngày 20/12 đến 22/12.';
    expect(contactHref(byChannel.messenger, question)).toBe(
      `https://m.me/the18thplace?text=${encodeURIComponent(question)}`,
    );
    expect(contactHref(byChannel.whatsapp, question)).toContain('https://wa.me/84912345678?text=');
    expect(contactHref(byChannel.zalo, question)).toBe('https://zalo.me/1234567890123');
  });

  it('tắt hết kênh thì nút không hiện', () => {
    const quickContact = settings({ channels: { zalo: false, phone: false, messenger: false, whatsapp: false } });
    expect(resolveQuickContact({ contactPhone: '0912345678', quickContact })).toBeNull();
  });

  it('mọi đường dẫn của nút đều được mục Số liệu đếm đúng kênh', () => {
    const resolved = resolveQuickContact({
      contactPhone: '0912345678',
      quickContact: settings({
        channels: { zalo: true, phone: true, messenger: true, whatsapp: true },
        messengerPage: 'the18thplace',
        whatsappPhone: '+6591234567',
      }),
    });
    for (const link of resolved!.links) {
      expect(contactChannelFromHref(contactHref(link, 'Chào bạn'))).toBe(link.channel);
    }
  });
});

describe('Giờ trả lời', () => {
  it('tính theo giờ Việt Nam', () => {
    expect(replyHourNow(new Date('2026-12-11T15:30:00Z'))).toBe(22);
    expect(replyHourNow(new Date('2026-12-11T17:00:00Z'))).toBe(0);
  });

  it('trong giờ, ngoài giờ, qua nửa đêm và cả ngày', () => {
    expect(isWithinReplyHours(7, 22, 7)).toBe(true);
    expect(isWithinReplyHours(7, 22, 21)).toBe(true);
    expect(isWithinReplyHours(7, 22, 22)).toBe(false);
    expect(isWithinReplyHours(7, 22, 3)).toBe(false);
    expect(isWithinReplyHours(20, 2, 23)).toBe(true);
    expect(isWithinReplyHours(20, 2, 1)).toBe(true);
    expect(isWithinReplyHours(20, 2, 10)).toBe(false);
    expect(isWithinReplyHours(0, 24, 3)).toBe(true);
    expect(isWithinReplyHours(9, 9, 3)).toBe(true);
  });
});

function adminRequest(body: unknown) {
  const token = createSessionToken()!;
  return new Request('http://localhost/api/admin/theme', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    },
    body: JSON.stringify(body),
  });
}

describe('Lưu nút nhắn nhanh', () => {
  it('lưu ở Thông tin chung, đăng giao diện không ghi đè, gói giao diện không mang theo', async () => {
    const res = await putAdminTheme(
      adminRequest({
        mode: 'brand',
        siteConfig: {
          brandName: 'The 18th Place',
          quickContact: { enabled: true, messengerPage: 'facebook.com/songhong.stay', callPhone: '0912 345 678' },
        },
      }),
    );
    expect(res.status).toBe(200);
    let saved = (await getCmsState()).siteConfig;
    expect(saved.quickContact).toMatchObject({ enabled: true, messengerPage: 'songhong.stay', callPhone: '0912345678' });

    const workspace = await getStudioWorkspaceData();
    await publishStudioConfig({ siteConfig: { ...workspace.siteConfig, quickContact: undefined } });
    saved = (await getCmsState()).siteConfig;
    expect(saved.quickContact?.messengerPage).toBe('songhong.stay');
    expect(JSON.stringify(designFromSite(saved))).not.toContain('songhong.stay');
  });

  it('nhận tên trang Facebook có dấu gạch ngang, dạng /pages/, bỏ tiền tố hệ thống và nhận zalo.me/s/', () => {
    expect(parseMessengerPage('https://www.facebook.com/the-18th-place')).toBe('the-18th-place');
    expect(parseMessengerPage('https://facebook.com/pages/The-18th/1234567890')).toBe('1234567890');
    expect(parseMessengerPage('https://facebook.com/sharer/sharer.php')).toBe('');
    expect(parseMessengerPage('https://facebook.com/groups/hanoi')).toBe('');
    expect(parseZaloOaUrl('https://zalo.me/s/4048912345')).toBe('https://zalo.me/s/4048912345');
    expect(parseZaloOaUrl('https://oa.zalo.me/the18th_oa')).toBe('https://zalo.me/the18th_oa');
  });
});
