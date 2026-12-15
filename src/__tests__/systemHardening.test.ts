import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { POST as postLogin } from '@/app/api/admin/login/route';
import { PUT as putPost, DELETE as deletePost } from '@/app/api/admin/posts/[id]/route';
import { POST as postPost } from '@/app/api/admin/posts/route';
import { GET as getState } from '@/app/api/admin/state/route';
import { PUT as putTheme } from '@/app/api/admin/theme/route';
import { POST as postUser } from '@/app/api/admin/users/route';
import { POST as postSetup } from '@/app/api/admin/users/setup/route';
import { GET as getAvailability } from '@/app/api/lom/availability/route';
import { POST as postBooking } from '@/app/api/lom/bookings/route';
import { GET as getCalendar } from '@/app/api/lom/calendar/route';
import { POST as postQuote } from '@/app/api/lom/quote/route';
import type { AdminUser } from '@/lib/admin-roles';
import { ADMIN_SESSION_COOKIE, createSessionToken, getAdminPrincipal } from '@/lib/auth';
import { sanitizeVideoEmbedUrl } from '@/lib/blocks/schema';
import { defaultFooterConfig, defaultHeaderConfig } from '@/lib/chrome-config';
import { setIdentityProviderForTests, type IdentityProvider } from '@/lib/identity';
import {
  clearLockedLocationCache,
  DEMO_LOCATION_HN_ID,
  DEMO_SPACE_HN_101_ID,
  fetchLomCatalog,
  LomGatewayError,
} from '@/lib/lom-client';
import { parseSafeMarkdown } from '@/lib/markdown';
import { loadStorefrontData } from '@/lib/page-data';
import { createRateLimiter } from '@/lib/rate-limit';
import { stripContactFromDesign } from '@/lib/theme-versions';
import { DEFAULT_THEME_SETTINGS } from '@/lib/themes';
import type { ThemeDesign } from '@/lib/types';

class FakeIdentity implements IdentityProvider {
  accounts = new Map<string, { uid: string; password: string | null }>();
  private next = 1;

  async signIn(email: string, password: string) {
    const account = this.accounts.get(email);
    if (!account || account.password === null || account.password !== password) {
      return { ok: false as const, reason: 'invalid' as const };
    }
    return { ok: true as const, uid: account.uid };
  }

  async ensureUser(email: string, password?: string) {
    const existing = this.accounts.get(email);
    if (existing) return { uid: existing.uid, existed: true };
    const uid = `hardening-uid-${this.next++}`;
    this.accounts.set(email, { uid, password: password ?? null });
    return { uid, existed: false };
  }

  async sendPasswordReset() {
    return true;
  }

  setPassword(email: string, password: string) {
    const account = this.accounts.get(email);
    if (account) account.password = password;
  }
}

const identity = new FakeIdentity();
let tempDir: string;
let prevDataFile: string | undefined;
let prevAllowShared: string | undefined;
let ipCounter = 1;

function reqJson(url: string, method: string, body?: unknown, cookie?: string, extraHeaders?: Record<string, string>) {
  const headers: Record<string, string> = {
    'x-real-ip': `198.51.100.${(ipCounter++ % 240) + 1}`,
    ...extraHeaders,
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  return new Request(`http://localhost${url}`, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function cookieFromResponse(res: Response): string {
  const raw = res.headers.get('set-cookie') ?? '';
  return raw.split(';')[0];
}

const routeParams = <T extends Record<string, string>>(value: T) => ({ params: Promise.resolve(value) });

beforeAll(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-hardening-'));
  prevDataFile = process.env.CMS_DATA_FILE;
  prevAllowShared = process.env.CMS_ALLOW_SHARED_PASSWORD;
  process.env.CMS_DATA_FILE = path.join(tempDir, 'cms-store.json');
  delete process.env.CMS_ALLOW_SHARED_PASSWORD;
  setIdentityProviderForTests(identity);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  clearLockedLocationCache();
});

afterAll(async () => {
  setIdentityProviderForTests(null);
  if (prevDataFile === undefined) delete process.env.CMS_DATA_FILE;
  else process.env.CMS_DATA_FILE = prevDataFile;
  if (prevAllowShared === undefined) delete process.env.CMS_ALLOW_SHARED_PASSWORD;
  else process.env.CMS_ALLOW_SHARED_PASSWORD = prevAllowShared;
  await fs.rm(tempDir, { recursive: true, force: true });
});

describe('system hardening regressions', () => {
  it('parseSafeMarkdown terminates on unspaced hashes and parses headings cleanly', () => {
    const blocks = parseSafeMarkdown('####\n#hashtag\n#1\n#\n\n## OK');
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    expect(blocks.some((block) => block.type === 'p')).toBe(true);
    expect(blocks.some((block) => block.type === 'h2' && block.segments.some((seg) => seg.text.includes('OK')))).toBe(true);
  });

  it('createRateLimiter evicts expired keys first and keeps active key limits past cap', () => {
    const overLimit = createRateLimiter(1000, 1);

    for (let i = 0; i < 4999; i++) {
      expect(overLimit(`expired-${i}`, 1000)).toBe(false);
    }

    expect(overLimit('active-anchor', 2400)).toBe(false);
    for (let i = 0; i < 5; i++) {
      expect(overLimit(`active-trigger-${i}`, 2500)).toBe(false);
    }

    expect(overLimit('active-anchor', 2600)).toBe(true);
    expect(overLimit('active-anchor', 3500)).toBe(false);
  });

  it('getAdminPrincipal returns null on malformed percent-encoded cookie', async () => {
    const req = new Request('http://localhost/api/admin/state', {
      headers: { Cookie: `${ADMIN_SESSION_COOKIE}=%E0%A4%A` },
    });
    await expect(getAdminPrincipal(req)).resolves.toBeNull();
  });

  it('PUT/DELETE /api/admin/posts/[id] rejects unsafe ids and returns 404 for missing post', async () => {
    const sharedCookie = `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(createSessionToken()!)}`;
    const setupRes = await postSetup(
      reqJson(
        '/api/admin/users/setup',
        'POST',
        {
          email: 'owner-hardening@example.com',
          name: 'Owner Hardening',
          password: 'owner-password-123',
        },
        sharedCookie,
      ),
    );
    expect(setupRes.ok).toBe(true);
    const ownerLoginRes = await postLogin(
      reqJson('/api/admin/login', 'POST', {
        email: 'owner-hardening@example.com',
        password: 'owner-password-123',
      }),
    );
    expect(ownerLoginRes.status).toBe(200);
    const ownerCookie = cookieFromResponse(ownerLoginRes);

    const inviteRes = await postUser(
      reqJson(
        '/api/admin/users',
        'POST',
        { email: 'writer-hardening@example.com', name: 'Writer Hardening', role: 'writer' },
        ownerCookie,
      ),
    );
    expect(inviteRes.status).toBe(201);
    const invited = (await inviteRes.json()) as { user: AdminUser };
    expect(invited.user.role).toBe('writer');

    identity.setPassword('writer-hardening@example.com', 'writer-password-123');
    const loginRes = await postLogin(
      reqJson('/api/admin/login', 'POST', {
        email: 'writer-hardening@example.com',
        password: 'writer-password-123',
      }),
    );
    expect(loginRes.status).toBe(200);
    const writerCookie = cookieFromResponse(loginRes);

    for (const unsafeId of ['bad id', '..']) {
      const putBad = await putPost(
        reqJson('/api/admin/posts/bad', 'PUT', { title: 'Test', bodyMarkdown: 'Body' }, ownerCookie),
        routeParams({ id: unsafeId }),
      );
      expect(putBad.status).toBe(400);
      await expect(putBad.json()).resolves.toMatchObject({ error: 'invalid_request' });

      const delBad = await deletePost(
        reqJson('/api/admin/posts/bad', 'DELETE', undefined, ownerCookie),
        routeParams({ id: unsafeId }),
      );
      expect(delBad.status).toBe(400);
      await expect(delBad.json()).resolves.toMatchObject({ error: 'invalid_request' });
    }

    const putMissing = await putPost(
      reqJson('/api/admin/posts/missing', 'PUT', { title: 'Test', bodyMarkdown: 'Body' }, ownerCookie),
      routeParams({ id: 'nonexistent-post-id' }),
    );
    expect(putMissing.status).toBe(404);
    await expect(putMissing.json()).resolves.toMatchObject({ error: 'not_found' });

    // GET /api/admin/state as writer strips sensitive fields and omits studio/storage blobs
    const writerStateRes = await getState(reqJson('/api/admin/state', 'GET', undefined, writerCookie));
    expect(writerStateRes.status).toBe(200);
    const writerState = (await writerStateRes.json()) as Record<string, unknown> & {
      siteConfig: Record<string, unknown>;
    };
    expect(writerState.siteConfig.seo).toBeUndefined();
    expect(writerState.siteConfig.quickContact).toBeUndefined();
    expect(writerState.siteConfig.contactEmail).toBe('');
    expect(writerState.siteConfig.contactPhone).toBe('');
    expect(writerState.draft).toBeUndefined();
    expect(writerState.snapshots).toBeUndefined();
    expect(writerState.themeVersions).toBeUndefined();
    expect(writerState.roomProfiles).toBeUndefined();
    expect(writerState.storage).toBeUndefined();

    // PUT /api/admin/theme enforces RBAC, payload cap, and brand input validation
    const writerThemeRes = await putTheme(
      reqJson('/api/admin/theme', 'PUT', { mode: 'draft', siteConfig: {} }, writerCookie),
    );
    expect(writerThemeRes.status).toBe(403);
    await expect(writerThemeRes.json()).resolves.toMatchObject({ error: 'forbidden' });

    const oversized = JSON.stringify({ mode: 'draft', siteConfig: { heroSubtitle: 'x'.repeat(1_050_000) } });
    const tooLargeRes = await putTheme(
      reqJson('/api/admin/theme', 'PUT', oversized, ownerCookie, {
        'Content-Type': 'application/json',
      }),
    );
    expect(tooLargeRes.status).toBe(413);
    await expect(tooLargeRes.json()).resolves.toMatchObject({ error: 'payload_too_large' });

    const badVerifyRes = await putTheme(
      reqJson(
        '/api/admin/theme',
        'PUT',
        {
          mode: 'brand',
          siteConfig: { seo: { googleVerification: 'not valid verification token!!!' } },
        },
        ownerCookie,
      ),
    );
    expect(badVerifyRes.status).toBe(400);
    await expect(badVerifyRes.json()).resolves.toMatchObject({ error: 'invalid_verification' });

    const badPhoneRes = await putTheme(
      reqJson(
        '/api/admin/theme',
        'PUT',
        { mode: 'brand', siteConfig: { quickContact: { zaloPhone: '123' } } },
        ownerCookie,
      ),
    );
    expect(badPhoneRes.status).toBe(400);
    await expect(badPhoneRes.json()).resolves.toMatchObject({ error: 'invalid_quick_contact' });

    const badMessengerRes = await putTheme(
      reqJson(
        '/api/admin/theme',
        'PUT',
        { mode: 'brand', siteConfig: { quickContact: { messengerPage: 'sharer' } } },
        ownerCookie,
      ),
    );
    expect(badMessengerRes.status).toBe(400);
    await expect(badMessengerRes.json()).resolves.toMatchObject({ error: 'invalid_quick_contact' });

    const badZaloRes = await putTheme(
      reqJson(
        '/api/admin/theme',
        'PUT',
        { mode: 'brand', siteConfig: { quickContact: { zaloOaUrl: 'https://evil.example/zalo' } } },
        ownerCookie,
      ),
    );
    expect(badZaloRes.status).toBe(400);
    await expect(badZaloRes.json()).resolves.toMatchObject({ error: 'invalid_quick_contact' });

    // Seed published post & verify loadStorefrontData preserves it when LOM upstream fails
    const createPostRes = await postPost(
      reqJson(
        '/api/admin/posts',
        'POST',
        {
          title: 'Tin giữ lại khi LOM lỗi',
          slug: 'tin-giu-lai-khi-lom-loi',
          bodyMarkdown: 'Nội dung bài viết kiểm thử fallback LOM.',
          status: 'published',
          attachedSpaceIds: [],
        },
        ownerCookie,
      ),
    );
    expect(createPostRes.status).toBe(201);

    vi.stubEnv('LOM_API_BASE', 'https://lom.invalid');
    vi.stubEnv('CMS_DEMO_LOM_SNAPSHOT', 'false');
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('upstream down'));

    const storefront = await loadStorefrontData({ locationCode: 'FAILTEST' });
    expect(storefront.lomUnavailable).toBe(true);
    expect(storefront.catalog.posts.some((post) => post.slug === 'tin-giu-lai-khi-lom-loi')).toBe(true);
  });

  it('rejects invalid dates, excessive night stays, excessive guests, and too many spaces across LOM endpoints', async () => {
    const badCalDate = await getCalendar(
      reqJson(
        `/api/lom/calendar?locationId=${DEMO_LOCATION_HN_ID}&spaceId=${DEMO_SPACE_HN_101_ID}&from=2026-02-31&to=2026-03-05`,
        'GET',
      ),
    );
    expect(badCalDate.status).toBe(400);

    const badCalOrder = await getCalendar(
      reqJson(
        `/api/lom/calendar?locationId=${DEMO_LOCATION_HN_ID}&spaceId=${DEMO_SPACE_HN_101_ID}&from=2027-03-10&to=2027-03-10`,
        'GET',
      ),
    );
    expect(badCalOrder.status).toBe(400);

    const badAvailOrder = await getAvailability(
      reqJson(
        `/api/lom/availability?locationId=${DEMO_LOCATION_HN_ID}&checkIn=2027-03-10&checkOut=2027-03-09&guests=2`,
        'GET',
      ),
    );
    expect(badAvailOrder.status).toBe(400);

    const badAvailGuests = await getAvailability(
      reqJson(
        `/api/lom/availability?locationId=${DEMO_LOCATION_HN_ID}&checkIn=2027-03-10&checkOut=2027-03-12&guests=51`,
        'GET',
      ),
    );
    expect(badAvailGuests.status).toBe(400);

    const tooManySpaces = Array.from({ length: 21 }, (_, idx) => `space-${idx + 1}`);
    const badQuoteSpaces = await postQuote(
      reqJson('/api/lom/quote', 'POST', {
        locationId: DEMO_LOCATION_HN_ID,
        spaceIds: tooManySpaces,
        checkIn: '2027-03-10',
        checkOut: '2027-03-12',
        guestCount: 2,
      }),
    );
    expect(badQuoteSpaces.status).toBe(400);

    const badQuoteDate = await postQuote(
      reqJson('/api/lom/quote', 'POST', {
        locationId: DEMO_LOCATION_HN_ID,
        spaceIds: [DEMO_SPACE_HN_101_ID],
        checkIn: '2026-02-31',
        checkOut: '2026-03-05',
        guestCount: 2,
      }),
    );
    expect(badQuoteDate.status).toBe(400);

    const badQuoteGuests = await postQuote(
      reqJson('/api/lom/quote', 'POST', {
        locationId: DEMO_LOCATION_HN_ID,
        spaceIds: [DEMO_SPACE_HN_101_ID],
        checkIn: '2027-03-10',
        checkOut: '2027-03-12',
        guestCount: 51,
      }),
    );
    expect(badQuoteGuests.status).toBe(400);

    const headers = { 'idempotency-key': 'hardening-idem-001' };
    const badBookingLongStay = await postBooking(
      reqJson(
        '/api/lom/bookings',
        'POST',
        {
          locationId: DEMO_LOCATION_HN_ID,
          spaceIds: [DEMO_SPACE_HN_101_ID],
          checkIn: '2027-01-01',
          checkOut: '2027-04-15',
          guestCount: 2,
          customerName: 'Nguyen Van A',
          customerPhone: '0909000111',
        },
        undefined,
        headers,
      ),
    );
    expect(badBookingLongStay.status).toBe(400);

    const badBookingDate = await postBooking(
      reqJson(
        '/api/lom/bookings',
        'POST',
        {
          locationId: DEMO_LOCATION_HN_ID,
          spaceIds: [DEMO_SPACE_HN_101_ID],
          checkIn: '2026-02-31',
          checkOut: '2026-03-02',
          guestCount: 2,
          customerName: 'Nguyen Van A',
          customerPhone: '0909000111',
        },
        undefined,
        headers,
      ),
    );
    expect(badBookingDate.status).toBe(400);

    const badBookingGuests = await postBooking(
      reqJson(
        '/api/lom/bookings',
        'POST',
        {
          locationId: DEMO_LOCATION_HN_ID,
          spaceIds: [DEMO_SPACE_HN_101_ID],
          checkIn: '2027-03-10',
          checkOut: '2027-03-12',
          guestCount: 51,
          customerName: 'Nguyen Van A',
          customerPhone: '0909000111',
        },
        undefined,
        headers,
      ),
    );
    expect(badBookingGuests.status).toBe(400);
  });

  it('fetchLomCatalog fails closed in production when LOM_API_BASE is unset and demo is not explicitly enabled', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('LOM_API_BASE', '');
    vi.stubEnv('CMS_DEMO_LOM_SNAPSHOT', '');

    let caught: unknown;
    try {
      await fetchLomCatalog();
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(LomGatewayError);
    expect(caught).toMatchObject({ code: 'lom_not_configured', status: 503 });
  });

  it('stripContactFromDesign clears map embeds, logos, socials, and tel/mailto links', () => {
    const header = defaultHeaderConfig({ brandName: 'Brand' });
    const footer = defaultFooterConfig({ brandName: 'Brand' });
    const sampleNav = header.navItems[0] ?? { label: 'Phòng', href: '/phong' };
    const sampleCol = footer.columns[0] ?? { links: [{ label: 'Bài viết', href: '/bai-viet' }] };
    const sampleLink = sampleCol.links[0] ?? { label: 'Bài viết', href: '/bai-viet' };
    const design: ThemeDesign = {
      theme: DEFAULT_THEME_SETTINGS,
      blocks: [
        {
          instanceId: 'map_embed_1',
          type: 'map_embed',
          variant: 'default',
          enabled: true,
          props: {
            title: 'Bản đồ',
            embedUrl: 'https://www.google.com/maps/embed?pb=demo',
            phone: '0909000111',
          },
        },
        {
          instanceId: 'hero_1',
          type: 'hero',
          variant: 'default',
          enabled: true,
          props: {
            title: 'Liên hệ',
            primaryCtaHref: 'tel:+84909000111',
            secondaryCtaHref: 'mailto:hello@oldbrand.vn',
            fallbackHref: '/phong',
          },
        },
      ],
      headerConfig: {
        ...header,
        logoUrl: '/uploads/old-logo.png',
        announcement: { ...header.announcement, linkHref: 'tel:0909000111' },
        navItems: [
          { ...sampleNav, label: 'Phòng', href: '/phong' },
          { ...sampleNav, label: 'Email', href: 'mailto:hello@oldbrand.vn' },
        ],
        cta: { ...header.cta, href: 'tel:0909000111' },
      },
      footerConfig: {
        ...footer,
        logoUrl: '/uploads/old-footer.png',
        socials: {
          facebook: 'https://facebook.com/oldbrand',
          instagram: 'https://instagram.com/oldbrand',
          tiktok: 'https://tiktok.com/@oldbrand',
          youtube: 'https://youtube.com/@oldbrand',
          zalo: 'https://zalo.me/0909000111',
        },
        columns: [
          {
            ...sampleCol,
            links: [
              { ...sampleLink, label: 'Bài viết', href: '/bai-viet' },
              { ...sampleLink, label: 'Gọi', href: 'tel:0909000111' },
            ],
          },
        ],
        ctaBanner: { ...footer.ctaBanner, buttonHref: 'mailto:book@oldbrand.vn' },
      },
    };

    const stripped = stripContactFromDesign(design);
    expect(stripped.blocks[0].props.embedUrl).toBe('');
    expect(stripped.blocks[0].props.phone).toBe('');
    expect(stripped.blocks[1].props.primaryCtaHref).toBe('');
    expect(stripped.blocks[1].props.secondaryCtaHref).toBe('');
    expect(stripped.blocks[1].props.fallbackHref).toBe('/phong');
    expect(stripped.headerConfig?.logoUrl).toBe('');
    expect(stripped.headerConfig?.announcement.linkHref).toBe('');
    expect(stripped.headerConfig?.navItems.map((i) => i.href)).toEqual(['/phong']);
    expect(stripped.headerConfig?.cta.href).toBe('');
    expect(stripped.footerConfig?.logoUrl).toBe('');
    expect(stripped.footerConfig?.socials).toEqual({
      facebook: '',
      instagram: '',
      tiktok: '',
      youtube: '',
      zalo: '',
    });
    expect(stripped.footerConfig?.columns[0].links.map((l) => l.href)).toEqual(['/bai-viet']);
    expect(stripped.footerConfig?.ctaBanner.buttonHref).toBe('');
  });

  it('sanitizeVideoEmbedUrl converts YouTube/Vimeo safely and rejects unsafe URLs', () => {
    expect(sanitizeVideoEmbedUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(sanitizeVideoEmbedUrl('https://vimeo.com/123456789')).toBe(
      'https://player.vimeo.com/video/123456789',
    );
    expect(sanitizeVideoEmbedUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeVideoEmbedUrl('https://evil.example/video')).toBe('');
  });
});
