import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GET as getAdminAnalytics } from '@/app/api/admin/analytics/route';
import { POST as postTrack } from '@/app/api/track/route';
import {
  analyticsDayKey,
  changePercent,
  classifyDevice,
  classifySource,
  contactChannelFromHref,
  dayRange,
  dropOffPercent,
  incrementsForEvent,
  isBotUserAgent,
  normalizeTrackedPath,
  parseAnalyticsEvent,
  shiftDayKey,
} from '@/lib/analytics';
import { getAnalyticsReport, readAnalyticsDays, recordAnalytics } from '@/lib/analytics-store';
import { ADMIN_SESSION_COOKIE, createSessionToken } from '@/lib/auth';

const PHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ZALO_UA =
  'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 Zalo android/12100';

let tempDir: string;
let prevDataFile: string | undefined;

beforeAll(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-analytics-'));
  prevDataFile = process.env.CMS_DATA_FILE;
  process.env.CMS_DATA_FILE = path.join(tempDir, 'cms-store.json');
});

afterAll(async () => {
  if (prevDataFile === undefined) delete process.env.CMS_DATA_FILE;
  else process.env.CMS_DATA_FILE = prevDataFile;
  await fs.rm(tempDir, { recursive: true, force: true });
});

function trackRequest(body: unknown, init: { ua?: string; cookie?: string; ip?: string; site?: string } = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'text/plain',
    'User-Agent': init.ua ?? PHONE_UA,
    'X-Forwarded-For': init.ip ?? '203.0.113.7',
  };
  if (init.cookie) headers.Cookie = init.cookie;
  if (init.site) headers['Sec-Fetch-Site'] = init.site;
  return new Request('https://the18thplace.vn/api/track', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function adminCookie() {
  return `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(createSessionToken()!)}`;
}

describe('Ngày theo giờ Việt Nam', () => {
  it('17 giờ UTC đã là ngày hôm sau ở Việt Nam', () => {
    expect(analyticsDayKey(new Date('2026-12-11T17:30:00Z'))).toBe('2026-12-12');
    expect(analyticsDayKey(new Date('2026-12-11T16:30:00Z'))).toBe('2026-12-11');
  });

  it('lùi ngày qua đầu tháng và lấy đủ số ngày', () => {
    expect(shiftDayKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(dayRange('2026-12-11', 3)).toEqual(['2026-12-09', '2026-12-10', '2026-12-11']);
  });
});

describe('Chỉ đếm trang công khai', () => {
  it('đưa đường dẫn về một dạng', () => {
    expect(normalizeTrackedPath('/')).toBe('/');
    expect(normalizeTrackedPath('/phong/')).toBe('/phong');
    expect(normalizeTrackedPath('/Phong/Phong-Deluxe?utm_source=fb')).toBe('/phong/phong-deluxe');
    expect(normalizeTrackedPath('/co-so/HN')).toBe('/co-so/hn');
  });

  it('bỏ trang quản trị, API và đường dẫn lạ', () => {
    expect(normalizeTrackedPath('/admin')).toBeNull();
    expect(normalizeTrackedPath('/api/track')).toBeNull();
    expect(normalizeTrackedPath('/phong/a/b')).toBeNull();
    expect(normalizeTrackedPath('/phong/<script>')).toBeNull();
    expect(normalizeTrackedPath('https://evil.example/')).toBeNull();
  });

  it('bỏ sự kiện lạ và kênh nhắn lạ', () => {
    expect(parseAnalyticsEvent({ e: 'hack' })).toBeNull();
    expect(parseAnalyticsEvent({ e: 'contact', ch: 'telegram' })).toBeNull();
    expect(parseAnalyticsEvent({ e: 'pageview', p: '/admin' })).toBeNull();
    expect(parseAnalyticsEvent({ e: 'booked', p: '/x', extra: 1 })).toEqual({ e: 'booked' });
  });

  it('chỉ giữ nguồn và chiến dịch ở trang đầu của lượt ghé', () => {
    expect(parseAnalyticsEvent({ e: 'pageview', p: '/', s: 'facebook', c: 'Tết 2027' })).toEqual({ e: 'pageview', p: '/' });
    expect(parseAnalyticsEvent({ e: 'pageview', p: '/', v: 1, s: 'Facebook', c: 'tet-2027' })).toEqual({
      e: 'pageview',
      p: '/',
      v: 1,
      s: 'facebook',
      c: 'tet-2027',
    });
  });
});

describe('Khách đến từ đâu', () => {
  it('nhận ra Google, Facebook, Zalo từ trang khách đến từ', () => {
    expect(classifySource({ referrer: 'https://www.google.com.vn/' })).toBe('google');
    expect(classifySource({ referrer: 'https://l.facebook.com/l.php?u=x' })).toBe('facebook');
    expect(classifySource({ referrer: 'https://zalo.me/abc' })).toBe('zalo');
    expect(classifySource({ referrer: 'https://news.example.vn/bai' })).toBe('other');
  });

  it('mã gắn trên link được ưu tiên', () => {
    expect(classifySource({ referrer: 'https://www.google.com/', utmSource: 'zalo' })).toBe('zalo');
  });

  it('mở trong ứng dụng Zalo mà không có trang khách đến từ vẫn tính là Zalo', () => {
    expect(classifySource({ userAgent: ZALO_UA })).toBe('zalo');
  });

  it('không có gì thì là gõ thẳng địa chỉ; đi giữa các trang của web không tính là nguồn khác', () => {
    expect(classifySource({})).toBe('direct');
    expect(classifySource({ referrer: 'https://the18thplace.vn/phong', ownHost: 'the18thplace.vn' })).toBe('direct');
  });
});

describe('Loại máy, máy tìm kiếm, link liên hệ', () => {
  it('phân biệt điện thoại và máy tính', () => {
    expect(classifyDevice(PHONE_UA)).toBe('mobile');
    expect(classifyDevice(DESKTOP_UA)).toBe('desktop');
  });

  it('bỏ máy tìm kiếm và bot xem trước link', () => {
    expect(isBotUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(true);
    expect(isBotUserAgent('facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)')).toBe(true);
    expect(isBotUserAgent(null)).toBe(true);
    expect(isBotUserAgent(PHONE_UA)).toBe(false);
    expect(isBotUserAgent(ZALO_UA)).toBe(false);
  });

  it('nhận ra link gọi điện, Zalo, Messenger, WhatsApp', () => {
    expect(contactChannelFromHref('tel:0243825181')).toBe('phone');
    expect(contactChannelFromHref('https://zalo.me/0912345678')).toBe('zalo');
    expect(contactChannelFromHref('https://m.me/the18thplace')).toBe('messenger');
    expect(contactChannelFromHref('https://wa.me/84912345678')).toBe('whatsapp');
    expect(contactChannelFromHref('/phong')).toBeNull();
    expect(contactChannelFromHref('https://notzalo.me/x')).toBeNull();
  });
});

describe('Cộng số', () => {
  it('trang phòng là bước đầu của đặt phòng; lượt ghé mới có nguồn và loại máy', () => {
    const incs = incrementsForEvent(
      { e: 'pageview', p: '/phong/deluxe', v: 1, r: 'https://www.google.com/' },
      { userAgent: PHONE_UA, ownHost: 'the18thplace.vn' },
    );
    expect(incs).toEqual([
      { field: 'pageviews' },
      { field: 'pages', key: '/phong/deluxe' },
      { field: 'funnel', key: 'view' },
      { field: 'visits' },
      { field: 'sources', key: 'google' },
      { field: 'devices', key: 'mobile' },
    ]);
  });

  it('phần trăm dừng lại và tăng giảm', () => {
    expect(dropOffPercent(10, 4)).toBe(60);
    expect(dropOffPercent(0, 0)).toBeNull();
    expect(changePercent(12, 10)).toBe(20);
    expect(changePercent(5, 0)).toBeNull();
  });
});

describe('Đếm qua /api/track và đọc ở trang Số liệu', () => {
  it('khách xem 3 trang và đặt phòng: 1 lượt ghé, 3 lượt xem, đủ 4 bước', async () => {
    const day = analyticsDayKey();
    const before = (await readAnalyticsDays([day]))[0];
    const send = (body: unknown) => postTrack(trackRequest(body, { site: 'same-origin' }));

    expect((await send({ e: 'pageview', p: '/', v: 1, r: 'https://www.facebook.com/' })).status).toBe(204);
    await send({ e: 'pageview', p: '/phong' });
    await send({ e: 'pageview', p: '/phong/deluxe' });
    await send({ e: 'quote' });
    await send({ e: 'submit' });
    await send({ e: 'booked' });
    await send({ e: 'contact', ch: 'zalo' });

    const after = (await readAnalyticsDays([day]))[0];
    expect(after.visits - before.visits).toBe(1);
    expect(after.pageviews - before.pageviews).toBe(3);
    expect(after.sources.facebook ?? 0).toBe((before.sources.facebook ?? 0) + 1);
    for (const step of ['view', 'quote', 'submit', 'booked'] as const) {
      expect((after.funnel[step] ?? 0) - (before.funnel[step] ?? 0)).toBe(1);
    }
    expect((after.contacts.zalo ?? 0) - (before.contacts.zalo ?? 0)).toBe(1);
  });

  it('không đếm người quản trị đang đăng nhập, bot, trang khác gửi tới, dữ liệu hỏng', async () => {
    const day = analyticsDayKey();
    const before = (await readAnalyticsDays([day]))[0].pageviews;
    await postTrack(trackRequest({ e: 'pageview', p: '/' }, { cookie: adminCookie() }));
    await postTrack(trackRequest({ e: 'pageview', p: '/' }, { ua: 'Googlebot/2.1 (+http://www.google.com/bot.html)' }));
    await postTrack(trackRequest({ e: 'pageview', p: '/' }, { site: 'cross-site' }));
    expect((await postTrack(trackRequest('{not json'))).status).toBe(204);
    expect((await readAnalyticsDays([day]))[0].pageviews).toBe(before);
  });

  it('gửi dồn dập từ một nơi thì chỉ đếm 60 lượt mỗi phút', async () => {
    const day = analyticsDayKey();
    const before = (await readAnalyticsDays([day]))[0].pageviews;
    for (let i = 0; i < 70; i++) {
      await postTrack(trackRequest({ e: 'pageview', p: '/bai-viet' }, { ip: '198.51.100.9' }));
    }
    expect((await readAnalyticsDays([day]))[0].pageviews - before).toBe(60);
  });

  it('báo cáo so với kỳ trước và có trang xem nhiều nhất', async () => {
    const today = '2025-06-10';
    await recordAnalytics([{ field: 'visits' }, { field: 'pageviews' }, { field: 'pages', key: '/' }], '2025-06-02');
    for (let i = 0; i < 3; i++) {
      await recordAnalytics([{ field: 'visits' }, { field: 'pageviews' }, { field: 'pages', key: '/phong' }], '2025-06-09');
    }
    const report = await getAnalyticsReport('7d', today);
    expect(report.from).toBe('2025-06-04');
    expect(report.current.totals.visits).toBe(3);
    expect(report.previous.visits).toBe(1);
    expect(report.current.topPages[0]).toEqual({ path: '/phong', views: 3 });
    expect(report.hasData).toBe(true);
  });

  it('trang Số liệu cần đăng nhập và khoảng thời gian đúng', async () => {
    expect((await getAdminAnalytics(new Request('http://localhost/api/admin/analytics?range=7d'))).status).toBe(401);
    const bad = await getAdminAnalytics(
      new Request('http://localhost/api/admin/analytics?range=1y', { headers: { Cookie: adminCookie() } }),
    );
    expect(bad.status).toBe(400);
    const ok = await getAdminAnalytics(
      new Request('http://localhost/api/admin/analytics?range=today', { headers: { Cookie: adminCookie() } }),
    );
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { range: string; current: { funnel: unknown[] } };
    expect(body.range).toBe('today');
    expect(body.current.funnel).toHaveLength(4);
  });

  it('chặn khóa prototype pollution (__proto__, constructor, prototype) và kiểm tra chặt host Google', async () => {
    const day = '2025-07-01';
    await recordAnalytics(
      [
        { field: 'pages', key: '__proto__' },
        { field: 'pages', key: 'constructor' },
        { field: 'campaigns', key: 'prototype' },
        { field: 'sources', key: classifySource({ referrer: 'https://google.evil.com/search' }) },
        { field: 'sources', key: classifySource({ referrer: 'https://www.google.com.vn/' }) },
      ],
      day,
    );
    const saved = (await readAnalyticsDays([day]))[0];
    expect(Object.prototype.hasOwnProperty.call(saved.pages, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(saved.pages, 'constructor')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(saved.campaigns, 'prototype')).toBe(false);
    expect(saved.sources.other).toBe(1);
    expect(saved.sources.google).toBe(1);
  });
});
