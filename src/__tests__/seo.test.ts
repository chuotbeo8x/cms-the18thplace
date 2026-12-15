import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUT as putAdminTheme } from '@/app/api/admin/theme/route';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { ADMIN_SESSION_COOKIE, createSessionToken } from '@/lib/auth';
import { defaultCmsState, getCmsState, getStudioWorkspaceData, publishStudioConfig } from '@/lib/cms-store';
import {
  buildLodgingJsonLd,
  buildRoomJsonLd,
  clipText,
  parseGoogleVerification,
  resolveSiteSeo,
  sanitizeSiteSeo,
  serializeJsonLd,
} from '@/lib/seo';
import { getPublicSiteInfo } from '@/lib/site-url';
import { designFromSite } from '@/lib/theme-versions';
import type { MergedSpace, SiteConfig } from '@/lib/types';

let tempDir: string;
let prevDataFile: string | undefined;

beforeAll(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-seo-'));
  prevDataFile = process.env.CMS_DATA_FILE;
  process.env.CMS_DATA_FILE = path.join(tempDir, 'cms-store.json');
});

afterAll(async () => {
  if (prevDataFile === undefined) delete process.env.CMS_DATA_FILE;
  else process.env.CMS_DATA_FILE = prevDataFile;
  await fs.rm(tempDir, { recursive: true, force: true });
});

function adminRequest(url: string, method: string, body?: unknown) {
  const token = createSessionToken()!;
  return new Request(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function site(overrides: Partial<SiteConfig> = {}): SiteConfig {
  return { ...defaultCmsState().siteConfig, ...overrides };
}

describe('Mã xác minh Google', () => {
  it('đọc được cả thẻ meta lẫn mã trần', () => {
    expect(parseGoogleVerification('<meta name="google-site-verification" content="abc_DEF-123" />')).toBe(
      'abc_DEF-123',
    );
    expect(parseGoogleVerification('  abc123  ')).toBe('abc123');
  });

  it('bỏ mã có ký tự lạ', () => {
    expect(parseGoogleVerification('abc"><script>')).toBe('');
    expect(parseGoogleVerification(42)).toBe('');
  });
});

describe('Làm sạch phần Hiện trên Google', () => {
  it('dữ liệu hỏng thì về mặc định', () => {
    expect(sanitizeSiteSeo(null)).toMatchObject({ title: '', propertyKind: 'hotel' });
    expect(sanitizeSiteSeo({ propertyKind: 'castle', shareImageUrl: 'javascript:alert(1)' })).toMatchObject({
      propertyKind: 'hotel',
      shareImageUrl: '',
    });
  });

  it('giữ loại resort và cắt chữ quá dài', () => {
    const seo = sanitizeSiteSeo({ propertyKind: 'resort', title: 'a'.repeat(500) });
    expect(seo.propertyKind).toBe('resort');
    expect(seo.title.length).toBe(120);
  });
});

describe('Tiêu đề và mô tả dùng thật', () => {
  it('ô trống thì lấy tên, khẩu hiệu và ảnh bìa', () => {
    const resolved = resolveSiteSeo(site({ brandName: 'Nhà Gỗ', tagline: 'Nghỉ bên suối' }));
    expect(resolved.title).toBe('Nhà Gỗ | Nghỉ bên suối');
    expect(resolved.description).toBe('Nghỉ bên suối');
    expect(resolved.imageUrl).toBe('/images/hero-courtyard.jpg');
  });

  it('ô đã điền thì dùng ô đó', () => {
    const resolved = resolveSiteSeo(
      site({
        seo: {
          title: 'Tiêu đề riêng',
          description: 'Mô tả riêng',
          shareImageUrl: '/images/a.jpg',
          propertyKind: 'resort',
          googleVerification: '',
        },
      }),
    );
    expect(resolved).toMatchObject({
      title: 'Tiêu đề riêng',
      description: 'Mô tả riêng',
      imageUrl: '/images/a.jpg',
    });
  });

  it('trang chủ mặc định không còn chữ LOM', () => {
    const resolved = resolveSiteSeo(defaultCmsState().siteConfig);
    expect(`${resolved.title} ${resolved.description}`).not.toMatch(/LOM/);
  });

  it('rút gọn mô tả dài ở chỗ hết từ và bỏ ký hiệu markdown', () => {
    const clipped = clipText(`## Tiêu đề\n\n**Đậm** ${'chữ '.repeat(80)}`, 50);
    expect(clipped.length).toBeLessThanOrEqual(50);
    expect(clipped).not.toMatch(/[#*]/);
    expect(clipped.endsWith('…')).toBe(true);
  });
});

describe('Địa chỉ web và việc mở cho Google', () => {
  it('chưa có SITE_URL thì chưa mở cho Google, vẫn có địa chỉ để tạo link', () => {
    const info = getPublicSiteInfo({ VERCEL_PROJECT_PRODUCTION_URL: 'cms-the18thplace.vercel.app' });
    expect(info).toEqual({
      baseUrl: 'https://cms-the18thplace.vercel.app',
      siteUrl: null,
      indexable: false,
    });
  });

  it('có SITE_URL thì mở cho Google', () => {
    const info = getPublicSiteInfo({ SITE_URL: 'the18thplace.vn/', VERCEL_ENV: 'production' });
    expect(info).toEqual({ baseUrl: 'https://the18thplace.vn', siteUrl: 'https://the18thplace.vn', indexable: true });
  });

  it('bản xem trước không bao giờ mở cho Google', () => {
    const info = getPublicSiteInfo({
      SITE_URL: 'https://the18thplace.vn',
      VERCEL_ENV: 'preview',
      VERCEL_URL: 'cms-abc.vercel.app',
    });
    expect(info.indexable).toBe(false);
    expect(info.baseUrl).toBe('https://cms-abc.vercel.app');
  });
});

describe('Dữ liệu cho Google', () => {
  const space = {
    id: 's1',
    slug: 'phong-deluxe',
    displayName: 'Phòng Deluxe',
    capacity: 3,
    amenities: ['Wifi'],
    galleryUrls: ['/images/room.jpg'],
    nightlyRate: 900000,
    weekendRate: 1200000,
    currency: 'VND',
  } as unknown as MergedSpace;

  it('trang chủ là khách sạn hoặc resort, có địa chỉ và điện thoại', () => {
    const data = buildLodgingJsonLd({
      site: site({ seo: { ...sanitizeSiteSeo(null), propertyKind: 'resort' } }),
      baseUrl: 'https://the18thplace.vn',
    });
    expect(data['@type']).toBe('Resort');
    expect(data.telephone).toBe('024 3825 1818');
    expect(data.address).toMatchObject({ '@type': 'PostalAddress', addressCountry: 'VN' });
    expect(data.image).toEqual(['https://the18thplace.vn/images/hero-courtyard.jpg']);
  });

  it('phòng có sức chứa và giá từ thấp nhất', () => {
    const data = buildRoomJsonLd({ site: site(), space, description: 'Mô tả', baseUrl: 'https://x.vn' });
    expect(data['@type']).toBe('HotelRoom');
    expect(data.occupancy).toMatchObject({ maxValue: 3 });
    expect(data.offers).toMatchObject({ priceSpecification: { price: 900000, priceCurrency: 'VND' } });
    expect(data.url).toBe('https://x.vn/phong/phong-deluxe');
  });

  it('không đóng được thẻ script bằng nội dung', () => {
    expect(serializeJsonLd({ name: '</script><script>alert(1)</script>' })).not.toContain('</script>');
  });
});

describe('Lưu phần Hiện trên Google', () => {
  it('lưu ở Thông tin chung, đăng giao diện không ghi đè, gói giao diện không mang theo', async () => {
    const res = await putAdminTheme(
      adminRequest('http://localhost/api/admin/theme', 'PUT', {
        mode: 'brand',
        siteConfig: {
          brandName: 'The 18th Place',
          seo: {
            title: 'Nghỉ dưỡng ven sông',
            description: 'Mô tả cho Google',
            shareImageUrl: '',
            propertyKind: 'resort',
            googleVerification: '<meta name="google-site-verification" content="code123" />',
          },
        },
      }),
    );
    expect(res.status).toBe(200);
    let saved = (await getCmsState()).siteConfig;
    expect(saved.seo).toMatchObject({ title: 'Nghỉ dưỡng ven sông', propertyKind: 'resort', googleVerification: 'code123' });

    const workspace = await getStudioWorkspaceData();
    await publishStudioConfig({ siteConfig: { ...workspace.siteConfig, seo: undefined } });
    saved = (await getCmsState()).siteConfig;
    expect(saved.seo?.title).toBe('Nghỉ dưỡng ven sông');

    expect(JSON.stringify(designFromSite(saved))).not.toContain('Nghỉ dưỡng ven sông');
  });
});

describe('Bản đồ trang và tệp hướng dẫn cho Google', () => {
  it('chưa có SITE_URL thì sitemap rỗng; khi có SITE_URL thì có trang chủ, phòng và bài đã đăng, không có bài nháp', async () => {
    const prevSiteUrl = process.env.SITE_URL;
    try {
      delete process.env.SITE_URL;
      expect(await sitemap()).toEqual([]);

      process.env.SITE_URL = 'https://the18thplace.vn';
      const entries = await sitemap();
      const urls = entries.map((entry) => new URL(entry.url).pathname);
      expect(urls).toContain('/');
      expect(urls).toContain('/phong');
      expect(urls.some((u) => u.startsWith('/phong/'))).toBe(true);
      expect(urls.some((u) => u.startsWith('/bai-viet/'))).toBe(true);
      const state = await getCmsState();
      for (const draft of state.posts.filter((p) => p.status === 'draft')) {
        expect(urls).not.toContain(`/bai-viet/${draft.slug}`);
      }
    } finally {
      if (prevSiteUrl === undefined) delete process.env.SITE_URL;
      else process.env.SITE_URL = prevSiteUrl;
    }
  });

  it('luôn chặn trang quản trị và bản xem trước; chưa có tên miền thì không đưa bản đồ trang', () => {
    const result = robots();
    const rules = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    expect(rules.disallow).toContain('/admin');
    expect(rules.disallow).toContain('/*?*preview=');
    expect(result.sitemap).toBeUndefined();
  });

  it('clipText giữ dấu gạch ngang giữa từ', () => {
    expect(clipText('- Check-in 14:00 & Wi-Fi miễn phí')).toBe('Check-in 14:00 & Wi-Fi miễn phí');
  });
});
