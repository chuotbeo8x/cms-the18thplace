import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PUT as putAdminRoom } from '@/app/api/admin/rooms/[lomSpaceId]/route';
import { POST as postAdminPost } from '@/app/api/admin/posts/route';
import { GET as getAdminState } from '@/app/api/admin/state/route';
import { DELETE as deleteAdminTheme, PUT as putAdminTheme } from '@/app/api/admin/theme/route';
import {
  GET as getAdminThemePresets,
  PUT as putAdminThemePresets,
} from '@/app/api/admin/theme/presets/route';
import {
  GET as getAdminThemeSnapshots,
  POST as postAdminThemeSnapshots,
} from '@/app/api/admin/theme/snapshots/route';
import { POST as postAdminUpload } from '@/app/api/admin/upload/route';
import { GET as getPublicAvailability } from '@/app/api/lom/availability/route';
import { GET as getPublicCatalog } from '@/app/api/lom/catalog/route';
import { GET as getPublicCalendar } from '@/app/api/lom/calendar/route';
import { POST as postPublicQuote } from '@/app/api/lom/quote/route';
import { POST as postPublicBooking } from '@/app/api/lom/bookings/route';
import { isHeroFullBleedOverlay } from '@/components/blocks/types';
import { isStudioPreviewMessage } from '@/components/admin/studio/protocol';
import { extractVisitorIp, isValidIpAddress } from '@/lib/api-utils';
import { ADMIN_SESSION_COOKIE, createSessionToken, verifySessionToken } from '@/lib/auth';
import {
  blocksToLegacySections,
  legacySectionsToBlocks,
  MAX_BLOCKS_PER_PAGE,
  sanitizeMapEmbedUrl,
  sanitizePageBlocks,
  sanitizeVideoEmbedUrl,
} from '@/lib/blocks/schema';
import { mergeLomCatalogWithCms } from '@/lib/catalog-merge';
import {
  formatFooterCopyright,
  MAX_FOOTER_COLUMNS,
  MAX_FOOTER_LINKS_PER_COLUMN,
  MAX_HEADER_NAV_ITEMS,
  sanitizeFooterConfig,
  sanitizeHeaderConfig,
} from '@/lib/chrome-config';
import {
  getCmsState,
  getStudioWorkspaceData,
  MAX_LOCATION_THEMES,
  readStateFromFirestore,
} from '@/lib/cms-store';
import {
  exportThemeToDtcgJson,
  formatOklchCss,
  generateShadcnPaletteFromSeed,
  hexToOklch,
  importThemeFromDtcgJson,
  oklchToHex,
  parseOklchCss,
} from '@/lib/design-tokens';
import {
  clearLockedLocationCache,
  DEMO_LOCATION_DL_ID,
  DEMO_LOCATION_HN_ID,
  DEMO_SPACE_DL_201_ID,
  DEMO_SPACE_HN_101_ID,
  DEMO_SPACE_HN_102_ID,
  fetchLomCatalog,
  getLockedLocationCode,
  isSingleLocationLocked,
} from '@/lib/lom-client';
import { parseSafeMarkdown } from '@/lib/markdown';
import { validateImageBuffer } from '@/lib/media-upload';
import {
  computeContrastRatio,
  isWcagAaPass,
  pickReadableInk,
  resolveEffectiveTheme,
  sanitizeThemeOverrides,
  THEME_PRESETS,
  themeToCssVariables,
} from '@/lib/themes';
import type { CmsState, LomCatalogResponse, PageBlock } from '@/lib/types';

let tempDir: string;
let prevDataFile: string | undefined;

beforeAll(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lom-cms-test-'));
  prevDataFile = process.env.CMS_DATA_FILE;
  process.env.CMS_DATA_FILE = path.join(tempDir, 'cms-store.json');
});

afterAll(async () => {
  if (prevDataFile === undefined) delete process.env.CMS_DATA_FILE;
  else process.env.CMS_DATA_FILE = prevDataFile;
  await fs.rm(tempDir, { recursive: true, force: true });
});

function adminHeaders() {
  const token = createSessionToken()!;
  return {
    'Content-Type': 'application/json',
    Cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
  };
}

describe('CMS ngoài — Nguyên tắc bất biến: Client không được tự sáng tác phòng', () => {
  it('loại bỏ hồ sơ phòng mồ côi khỏi danh mục công khai và giữ nguyên giá/sức chứa LOM', async () => {
    const lomCatalog: LomCatalogResponse = await fetchLomCatalog();
    const fakeRoomId = '99999999-9999-4999-8999-999999999999';

    const stateWithInventedRoom: CmsState = {
      siteConfig: {
        brandName: 'The 18th Place',
        tagline: 'Test',
        heroBadge: '',
        heroTitle: 'Test',
        heroSubtitle: '',
        heroImageUrl: '/images/hero-courtyard.jpg',
        storyTitle: 'Story',
        storyMarkdown: '',
        contactEmail: '',
        contactPhone: '',
        contactAddress: '',
        footerNote: '',
        themeId: 'boutique',
        customTheme: {},
        sections: [],
        updatedAt: '2026-12-05T00:00:00Z',
      },
      locationThemes: {},
      roomProfiles: {
        [DEMO_SPACE_HN_101_ID]: {
          lomSpaceId: DEMO_SPACE_HN_101_ID,
          customTitle: 'Suite Hoa Sen (Tiêu đề Marketing)',
          slug: 'suite-hoa-sen',
          subtitle: 'View hồ tĩnh lặng',
          editorialMarkdown: '## Không gian\nÁnh sáng dịu nhẹ.',
          highlights: ['Bồn tắm đá'],
          galleryUrls: ['/images/room-deluxe.jpg'],
          videoUrl: '',
          seoTitle: 'Suite Hoa Sen',
          seoDescription: 'Mô tả SEO',
          featured: true,
          sortOrder: 1,
          updatedAt: '2026-12-05T00:00:00Z',
        },
        [fakeRoomId]: {
          lomSpaceId: fakeRoomId,
          customTitle: 'Phòng VIP tự sáng tác không có trên LOM',
          slug: 'phong-vip-ao',
          subtitle: 'Không được phép xuất hiện',
          editorialMarkdown: 'Nội dung giả',
          highlights: [],
          galleryUrls: ['/images/room-garden.jpg'],
          videoUrl: '',
          seoTitle: '',
          seoDescription: '',
          featured: true,
          sortOrder: 0,
          updatedAt: '2026-12-05T00:00:00Z',
        },
      },
      posts: [
        {
          id: 'p1',
          slug: 'bai-viet-mau',
          title: 'Bài viết mẫu',
          excerpt: '',
          category: 'Cẩm nang',
          coverImageUrl: '',
          bodyMarkdown: 'Nội dung',
          status: 'published',
          locationCode: 'HN',
          attachedSpaceIds: [DEMO_SPACE_HN_101_ID, fakeRoomId],
          seoTitle: '',
          seoDescription: '',
          publishedAt: '2026-12-05T00:00:00Z',
          createdAt: '2026-12-05T00:00:00Z',
          updatedAt: '2026-12-05T00:00:00Z',
        },
        {
          id: 'p2',
          slug: 'bai-nhap',
          title: 'Bài nháp',
          excerpt: '',
          category: 'Cẩm nang',
          coverImageUrl: '',
          bodyMarkdown: 'Nháp',
          status: 'draft',
          locationCode: 'HN',
          attachedSpaceIds: [DEMO_SPACE_HN_102_ID],
          seoTitle: '',
          seoDescription: '',
          publishedAt: null,
          createdAt: '2026-12-05T00:00:00Z',
          updatedAt: '2026-12-05T00:00:00Z',
        },
      ],
    };

    const merged = mergeLomCatalogWithCms(lomCatalog, stateWithInventedRoom, {
      includeDraftPosts: false,
    });

    expect(merged.spaces.some((s) => s.id === fakeRoomId)).toBe(false);
    expect(merged.archivedProfiles).toHaveLength(1);
    expect(merged.archivedProfiles[0].lomSpaceId).toBe(fakeRoomId);

    const realRoom = merged.spaces.find((s) => s.id === DEMO_SPACE_HN_101_ID)!;
    expect(realRoom.displayName).toBe('Suite Hoa Sen (Tiêu đề Marketing)');
    expect(realRoom.name).toBe('Indochine Deluxe Suite');
    expect(realRoom.nightlyRate).toBe(1_450_000);
    expect(realRoom.weekendRate).toBe(1_850_000);
    expect(realRoom.capacity).toBe(4);
    expect(realRoom.extraGuestFee).toBe(250_000);

    // Bài nháp bị ẩn, còn bài xuất bản tự lọc bỏ fakeRoomId khỏi attachedSpaceIds
    expect(merged.posts.map((p) => p.id)).toEqual(['p1']);
    expect(merged.posts[0].attachedSpaceIds).toEqual([DEMO_SPACE_HN_101_ID]);
  });

  it('chặn PUT /api/admin/rooms/[fake] trả 403, bảo vệ session, và chỉ lưu hồ sơ cho phòng LOM thật', async () => {
    const fakeRoomId = '99999999-9999-4999-8999-999999999999';

    // 1. Không có cookie admin -> 401
    const unauthRes = await putAdminRoom(
      new Request(`http://localhost/api/admin/rooms/${DEMO_SPACE_HN_101_ID}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customTitle: 'Hacker' }),
      }),
      { params: Promise.resolve({ lomSpaceId: DEMO_SPACE_HN_101_ID }) },
    );
    expect(unauthRes.status).toBe(401);

    // 2. Có cookie admin nhưng mã phòng không có trên LOM -> 403 room_not_in_lom_catalog
    const inventedRes = await putAdminRoom(
      new Request(`http://localhost/api/admin/rooms/${fakeRoomId}`, {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({ customTitle: 'Phòng tự chế' }),
      }),
      { params: Promise.resolve({ lomSpaceId: fakeRoomId }) },
    );
    expect(inventedRes.status).toBe(403);
    expect(await inventedRes.json()).toMatchObject({ error: 'room_not_in_lom_catalog' });

    // 3. Phòng thật từ LOM -> cho phép cập nhật bài giới thiệu, vẫn giữ giá gốc LOM (bỏ qua mọi giá giả gửi lên)
    const validRes = await putAdminRoom(
      new Request(`http://localhost/api/admin/rooms/${DEMO_SPACE_HN_101_ID}`, {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          customTitle: 'Deluxe Sân Vườn Ánh Nắng',
          subtitle: 'Tự sinh từ LOM HN - P101',
          editorialMarkdown: '## Chi tiết\nGỗ tếch tự nhiên.',
          highlights: ['Hồ cảnh quan', 'Bồn tắm đá'],
          featured: true,
          nightlyRate: 1, // Phải bị bỏ qua hoàn toàn
        }),
      }),
      { params: Promise.resolve({ lomSpaceId: DEMO_SPACE_HN_101_ID }) },
    );
    expect(validRes.status).toBe(200);

    // 4. Đọc lại từ public catalog API
    const catRes = await getPublicCatalog(new Request('http://localhost/api/lom/catalog?locationCode=HN'));
    expect(catRes.status).toBe(200);
    const catJson = await catRes.json();
    const room101 = catJson.spaces.find((s: { id: string }) => s.id === DEMO_SPACE_HN_101_ID);
    expect(room101.displayName).toBe('Deluxe Sân Vườn Ánh Nắng');
    expect(room101.nightlyRate).toBe(1_450_000);

    // 5. Bài viết gắn phòng giả -> 400 invalid_attached_space
    const badPostRes = await postAdminPost(
      new Request('http://localhost/api/admin/posts', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({
          title: 'Bài review',
          bodyMarkdown: 'Nội dung',
          status: 'published',
          attachedSpaceIds: [fakeRoomId],
        }),
      }),
    );
    expect(badPostRes.status).toBe(400);
    expect(await badPostRes.json()).toMatchObject({ error: 'invalid_attached_space' });

    // 6. Bài viết gắn phòng LOM thật -> 201 thành công
    const okPostRes = await postAdminPost(
      new Request('http://localhost/api/admin/posts', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({
          title: 'Trải nghiệm ban công Indochine',
          bodyMarkdown: '## Không gian mở\nNgắm bình minh phố cổ.',
          status: 'published',
          locationCode: 'HN',
          attachedSpaceIds: [DEMO_SPACE_HN_101_ID],
        }),
      }),
    );
    expect(okPostRes.status).toBe(201);
  });

  it('hỗ trợ kiểm tra lịch trống, báo giá (cuối tuần/voucher/phụ thu) và gửi đơn pending với Idempotency-Key', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const d10 = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    const d12 = new Date(Date.now() + 12 * 86_400_000).toISOString().slice(0, 10);
    const d30 = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

    const calRes = await getPublicCalendar(
      new Request(
        `http://localhost/api/lom/calendar?locationId=${DEMO_LOCATION_HN_ID}&spaceId=${DEMO_SPACE_HN_101_ID}&from=${today}&to=${d30}`,
      ),
    );
    expect(calRes.status).toBe(200);
    const calJson = await calRes.json();
    expect(Array.isArray(calJson.unavailableDates)).toBe(true);
    expect(calJson.unavailableDates).toHaveLength(2);

    const quoteRes = await postPublicQuote(
      new Request('http://localhost/api/lom/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: DEMO_LOCATION_HN_ID,
          spaceIds: [DEMO_SPACE_HN_102_ID],
          checkIn: d10,
          checkOut: d12,
          guestCount: 3,
          voucherCode: 'WELCOME10',
        }),
      }),
    );
    expect(quoteRes.status).toBe(200);
    const { quote } = await quoteRes.json();
    expect(quote.nights).toBe(2);
    expect(quote.extraGuests).toBe(1);
    expect(quote.extraGuestFeeTotal).toBe(400_000);
    expect(quote.voucherDiscount).toBeGreaterThan(0);

    const bookingRes = await postPublicBooking(
      new Request('http://localhost/api/lom/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'cms-booking-test-0001',
        },
        body: JSON.stringify({
          locationId: DEMO_LOCATION_HN_ID,
          spaceIds: [DEMO_SPACE_HN_102_ID],
          checkIn: d10,
          checkOut: d12,
          guestCount: 3,
          customerName: 'Nguyễn Minh Tâm',
          customerPhone: '0909123456',
          voucherCode: 'WELCOME10',
          totalAmount: 1, // Cố tình giả giá tiền -> phải bị bỏ qua
        }),
      }),
    );
    expect(bookingRes.status).toBe(201);
    const bookingJson = await bookingRes.json();
    expect(bookingJson.booking.bookingStatus).toBe('pending');
    expect(bookingJson.booking.pricing.totalAmount).toBe(quote.totalAmount);
  });

  it('xử lý multiple theme, custom theme theo cơ sở, lọc CSS/Markdown nguy hiểm và HMAC session', async () => {
    const custom = sanitizeThemeOverrides({
      primary: '#1b4332',
      accent: 'red; background:url(javascript:alert(1))',
      fontPairing: 'warm_humanist',
      radius: 'rounded',
    });
    expect(custom.primary).toBe('#1B4332');
    expect(custom.accent).toBeUndefined();
    expect(custom.fontPairing).toBe('warm_humanist');

    const effective = resolveEffectiveTheme(
      { themeId: 'boutique', customTheme: { primary: '#112233' } },
      { themeId: 'minimal', custom: { accent: '#0E7490' } },
    );
    expect(effective.id).toBe('minimal');
    expect(effective.primary).toBe('#112233');
    expect(effective.accent).toBe('#0E7490');
    const vars = themeToCssVariables(effective);
    expect(vars['--theme-primary']).toBe('#112233');
    expect(vars['--theme-radius-lg']).toBe('10px');

    const themeSaveRes = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          siteConfig: {
            themeId: 'homestay',
            customTheme: { primary: '#9A3412' },
          },
          locationThemes: {
            DL: { themeId: 'minimal', custom: { accent: '#0F766E' } },
          },
        }),
      }),
    );
    expect(themeSaveRes.status).toBe(200);
    const savedTheme = await themeSaveRes.json();
    expect(savedTheme.siteConfig.themeId).toBe('homestay');
    expect(savedTheme.locationThemes.DL.themeId).toBe('minimal');

    const blocks = parseSafeMarkdown(
      '## Tiêu đề\nĐoạn **đậm** [an toàn](https://the18thplace.vn) và [xấu](javascript:alert(1))\n\n![x](javascript:alert(2))\n\n<script>alert(3)</script>',
    );
    expect(blocks[0].type).toBe('h2');
    const pBlock = blocks.find((b) => b.type === 'p')!;
    expect(pBlock.type === 'p' && pBlock.segments.filter((s) => s.type === 'link')).toHaveLength(1);
    expect(blocks.some((b) => b.type === 'image')).toBe(false);

    const now = 1_700_000_000_000;
    const tok = createSessionToken(now, 'test-secret')!;
    expect(verifySessionToken(tok, now + 60_000, 'test-secret')).toBe(true);
    expect(verifySessionToken(`${tok}tamper`, now + 60_000, 'test-secret')).toBe(false);
    expect(verifySessionToken(tok, now + 1000 * 60 * 60 * 13, 'test-secret')).toBe(false);
  });

  it('kiểm tra magic-byte /api/admin/upload và ánh xạ Firestore cms_* collections chuẩn xác', async () => {
    // 1. validateImageBuffer nhận PNG/JPG, chặn SVG/HTML giả mạo MIME
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    expect(validateImageBuffer(validPng)).toEqual({ ext: 'png', contentType: 'image/png' });
    const fakeSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(validateImageBuffer(fakeSvg)).toBeNull();

    // 2. Chưa đăng nhập upload -> 401
    const fdUnauth = new FormData();
    fdUnauth.set('file', new File([validPng], 'room.png', { type: 'image/png' }));
    const unauthUp = await postAdminUpload(
      new Request('http://localhost/api/admin/upload', { method: 'POST', body: fdUnauth }),
    );
    expect(unauthUp.status).toBe(401);

    // 3. Có cookie admin nhưng gửi payload giả mạo ảnh -> 400 invalid_image_file
    const token = createSessionToken()!;
    const cookieHeader = `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`;
    const fdSpoof = new FormData();
    fdSpoof.set('file', new File([fakeSvg], 'evil.png', { type: 'image/png' }));
    const spoofRes = await postAdminUpload(
      new Request('http://localhost/api/admin/upload', {
        method: 'POST',
        headers: { Cookie: cookieHeader },
        body: fdSpoof,
      }),
    );
    expect(spoofRes.status).toBe(400);
    expect(await spoofRes.json()).toMatchObject({ error: 'invalid_image_file' });

    // 4. Ảnh PNG hợp lệ -> 201 và lưu đường dẫn uploads sạch, dọn tệp sau test
    const fdOk = new FormData();
    fdOk.set('file', new File([validPng], 'room.png', { type: 'image/png' }));
    fdOk.set('folder', 'rooms');
    const okRes = await postAdminUpload(
      new Request('http://localhost/api/admin/upload', {
        method: 'POST',
        headers: { Cookie: cookieHeader },
        body: fdOk,
      }),
    );
    expect(okRes.status).toBe(201);
    const upJson = await okRes.json();
    expect(upJson.url).toMatch(/^\/uploads\/rooms\/[0-9a-f-]+\.png$/);
    await fs.rm(path.join(process.cwd(), 'public', upJson.url), { force: true });

    // 5. Ánh xạ dữ liệu từ Cloud Firestore (giả lập collection docs) -> loại phòng mồ côi
    const fakeRoomId = '88888888-8888-4888-8888-888888888888';
    const mockDb = {
      collection: (name: string) => {
        if (name === 'cms_site_config') {
          return {
            doc: () => ({
              get: async () => ({
                exists: true,
                data: () => ({
                  brandName: 'The 18th Place Firebase',
                  themeId: 'minimal',
                  heroImageUrl: 'https://firebasestorage.googleapis.com/v0/b/demo/o/hero.jpg?alt=media',
                }),
              }),
            }),
          };
        }
        if (name === 'cms_location_themes') {
          return {
            get: async () => ({
              docs: [{ id: 'hn', data: () => ({ themeId: 'boutique' }) }],
            }),
          };
        }
        if (name === 'cms_room_profiles') {
          return {
            get: async () => ({
              docs: [
                {
                  id: DEMO_SPACE_HN_101_ID,
                  data: () => ({ customTitle: 'Suite từ Firestore', featured: true }),
                },
                {
                  id: fakeRoomId,
                  data: () => ({ customTitle: 'Phòng ảo chèn vào Firestore', featured: true }),
                },
              ],
            }),
          };
        }
        if (name === 'cms_posts') {
          return {
            get: async () => ({
              docs: [
                {
                  id: 'fb-post-1',
                  data: () => ({
                    slug: 'bai-tu-firestore',
                    title: 'Bài viết Firestore',
                    bodyMarkdown: '## Nội dung từ Firebase',
                    status: 'published',
                    locationCode: 'HN',
                    attachedSpaceIds: [DEMO_SPACE_HN_101_ID, fakeRoomId],
                    publishedAt: '2026-12-05T10:00:00Z',
                  }),
                },
              ],
            }),
          };
        }
        throw new Error(`Unexpected collection ${name}`);
      },
    };

    const fsState = await readStateFromFirestore(mockDb as unknown as Parameters<typeof readStateFromFirestore>[0]);
    expect(fsState.siteConfig.brandName).toBe('The 18th Place Firebase');
    expect(fsState.siteConfig.themeId).toBe('minimal');
    expect(fsState.locationThemes.HN.themeId).toBe('boutique');

    const lomCatalog = await fetchLomCatalog();
    const mergedFromFs = mergeLomCatalogWithCms(lomCatalog, fsState);
    expect(mergedFromFs.spaces.some((s) => s.id === fakeRoomId)).toBe(false);
    expect(mergedFromFs.archivedProfiles.map((a) => a.lomSpaceId)).toEqual([fakeRoomId]);
    expect(mergedFromFs.spaces.find((s) => s.id === DEMO_SPACE_HN_101_ID)?.displayName).toBe(
      'Suite từ Firestore',
    );
    expect(mergedFromFs.posts[0].attachedSpaceIds).toEqual([DEMO_SPACE_HN_101_ID]);
  });
});

describe('Visual Theme & Block Studio — Bảo mật, Bất biến LOM & API Nháp/Xuất bản', () => {
  it('làm sạch schema 16 khối: chặn XSS, URL độc hại, CSS injection, giới hạn 25 khối và khóa 1 chiều phòng LOM', () => {
    // 1. Video & Map embed sanitizer
    expect(sanitizeVideoEmbedUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(sanitizeVideoEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(sanitizeVideoEmbedUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(sanitizeVideoEmbedUrl('https://vimeo.com/76979871')).toBe(
      'https://player.vimeo.com/video/76979871',
    );
    expect(sanitizeVideoEmbedUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeVideoEmbedUrl('https://evil.example.com/embed/abc')).toBe('');
    expect(sanitizeVideoEmbedUrl('data:text/html,<script>alert(1)</script>')).toBe('');

    expect(sanitizeMapEmbedUrl('https://evil.example.com/maps/embed?pb=123')).toBe('');
    expect(sanitizeMapEmbedUrl('javascript:alert(1)')).toBe('');
    expect(
      sanitizeMapEmbedUrl('https://www.google.com/maps/embed?pb=!1m18!1m12'),
    ).toBe('https://www.google.com/maps/embed?pb=!1m18!1m12');
    expect(sanitizeMapEmbedUrl('https://evil.example.com/maps', '18 Hàng Bạc, Hà Nội')).toContain(
      'https://maps.google.com/maps?q=',
    );

    // 2. SanitizePageBlocks: rich_text XSS/href, CSS injection in customBg, LOM rooms invariant
    const sanitized = sanitizePageBlocks([
      {
        instanceId: 'blk_rt_1',
        type: 'rich_text',
        enabled: true,
        variant: 'invalid_variant',
        style: {
          tone: 'surface',
          customBg: '#FFF; background:url(javascript:alert(1))',
        },
        props: {
          title: 'Giới thiệu',
          markdown: '<script>alert(1)</script>\n\nĐoạn **an toàn** [xấu](javascript:alert(2))',
          ctaLabel: 'Bấm ngay',
          ctaHref: 'javascript:alert(3)',
          imageUrl: 'javascript:alert(4)',
        },
      },
      {
        instanceId: 'blk_rooms_1',
        type: 'rooms',
        enabled: true,
        variant: 'grid_only',
        style: {
          customBg: '#f8f5ef',
        },
        props: {
          title: 'Phòng thật',
          locationCode: 'hn',
          columns: 3,
          maxItems: 8,
          // Cố tình chèn phòng ảo và giá ảo -> phải bị loại bỏ hoàn toàn
          spaces: [{ id: 'fake-room', name: 'Phòng ảo', nightlyRate: 1 }],
          nightlyRate: 99,
          customPrices: { [DEMO_SPACE_HN_101_ID]: 1 },
        },
      },
      {
        instanceId: 'blk_vid_1',
        type: 'video_showcase',
        enabled: true,
        variant: 'cinematic_wide',
        props: {
          title: 'Video',
          videoUrl: 'https://malicious.site/video.mp4',
        },
      },
    ]);

    expect(sanitized).toHaveLength(3);
    const rt = sanitized[0];
    expect(rt.variant).toBe('centered'); // fallback variant hợp lệ đầu tiên
    expect(rt.style?.customBg).toBeUndefined(); // chặn CSS injection
    expect(rt.props.ctaHref).toBe(''); // chặn javascript: href
    expect(rt.props.imageUrl).toBe(''); // chặn javascript: image
    // Khi đi qua SafeMarkdown không có link nguy hiểm hay HTML thực thi
    const parsedMd = parseSafeMarkdown(String(rt.props.markdown));
    expect(parsedMd.some((b) => b.type === 'p' && b.segments.some((s) => s.type === 'link'))).toBe(false);

    const roomsBlk = sanitized[1];
    expect(roomsBlk.style?.customBg).toBe('#F8F5EF');
    expect(roomsBlk.props.locationCode).toBe('HN');
    expect(roomsBlk.props.columns).toBe(3);
    expect('spaces' in roomsBlk.props).toBe(false);
    expect('nightlyRate' in roomsBlk.props).toBe(false);
    expect('customPrices' in roomsBlk.props).toBe(false);

    const vidBlk = sanitized[2];
    expect(vidBlk.props.videoUrl).toBe('');

    // 3. Giới hạn tối đa MAX_BLOCKS_PER_PAGE = 25 khối
    const overflowInput = Array.from({ length: 40 }, (_, i) => ({
      instanceId: `blk_spacer_${i}`,
      type: 'spacer_divider',
      enabled: true,
      variant: 'hairline',
      props: { heightPx: 24 },
    }));
    expect(sanitizePageBlocks(overflowInput)).toHaveLength(MAX_BLOCKS_PER_PAGE);
  });

  it('tương thích ngược legacySectionsToBlocks <-> blocksToLegacySections', () => {
    const legacy = [
      { id: 'hero' as const, enabled: true },
      { id: 'rooms' as const, enabled: true, title: 'Hạng phòng nổi bật', subtitle: 'Đồng bộ LOM' },
      { id: 'promotions' as const, enabled: false },
      { id: 'contact' as const, enabled: true, title: 'Liên hệ lễ tân' },
    ];
    const blocks = legacySectionsToBlocks(legacy, {
      brandName: 'The 18th Place',
      heroTitle: 'Tiêu đề Hero',
      heroImageUrl: '/images/hero-courtyard.jpg',
    });

    expect(blocks.map((b) => b.type)).toEqual(['hero', 'rooms', 'promotions', 'contact']);
    expect(blocks[0].props.title).toBe('Tiêu đề Hero');
    expect(blocks[1].props.title).toBe('Hạng phòng nổi bật');
    expect(blocks[2].enabled).toBe(false);

    const roundTripped = blocksToLegacySections(blocks);
    expect(roundTripped.find((s) => s.id === 'rooms')).toMatchObject({
      id: 'rooms',
      enabled: true,
      title: 'Hạng phòng nổi bật',
    });
    expect(roundTripped.find((s) => s.id === 'promotions')?.enabled).toBe(false);
    expect(roundTripped.find((s) => s.id === 'articles')?.enabled).toBe(false);
  });

  it('hỗ trợ mở rộng token giao diện (fontScale, shadowStyle, sectionDensity, footerStyle, luxury_cormorant, pill) & WCAG AA', () => {
    const overrides = sanitizeThemeOverrides({
      primary: '#234232',
      primaryInk: '#FFFFFF',
      fontPairing: 'luxury_cormorant',
      fontScale: 'editorial_large',
      radius: 'pill',
      shadowStyle: 'elevated',
      sectionDensity: 'cozy',
      headerStyle: 'solid',
      footerStyle: 'compact',
    });

    const effective = resolveEffectiveTheme({ themeId: 'boutique', customTheme: overrides });
    expect(effective.fontPairing).toBe('luxury_cormorant');
    expect(effective.fontScale).toBe('editorial_large');
    expect(effective.radius).toBe('pill');
    expect(effective.shadowStyle).toBe('elevated');
    expect(effective.sectionDensity).toBe('cozy');
    expect(effective.headerStyle).toBe('solid');
    expect(effective.footerStyle).toBe('compact');

    const vars = themeToCssVariables(effective);
    expect(vars['--theme-font-scale']).toBe('1.08');
    expect(vars['--theme-space-unit']).toBe('0.82');
    expect(vars['--theme-radius-lg']).toBe('32px');
    expect(vars['--theme-font-display']).toContain('--font-cormorant');
    expect(vars['--shadow-card']).toContain('48px');

    // WCAG AA contrast helpers
    expect(computeContrastRatio('#234232', '#FFFFFF')).toBeGreaterThan(10);
    expect(isWcagAaPass('#234232', '#FFFFFF')).toBe(true);
    expect(isWcagAaPass('#EEEEEE', '#FFFFFF')).toBe(false);
    expect(pickReadableInk('#234232')).toBe('#FFFFFF');
    expect(pickReadableInk('#F8F5EF')).toBe('#111827');
  });

  it('kiểm thử đầy đủ API Studio: Lưu nháp không ghi đè bản xuất bản, Xuất bản tạo snapshot, Hủy nháp, Presets & Khôi phục snapshot', async () => {
    // 1. Xuất bản cấu hình gốc V1
    const pubV1 = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          mode: 'publish',
          snapshotLabel: 'Bản gốc V1',
          siteConfig: {
            themeId: 'boutique',
            customTheme: { primary: '#234232', footerStyle: 'editorial_giant' },
            blocks: [
              {
                instanceId: 'blk_hero_v1',
                type: 'hero',
                enabled: true,
                variant: 'full_bleed',
                props: { title: 'Tiêu đề bản V1' },
              },
            ],
          },
        }),
      }),
    );
    expect(pubV1.status).toBe(200);
    const pubV1Json = await pubV1.json();
    expect(pubV1Json.mode).toBe('publish');
    expect(pubV1Json.snapshot.label).toBe('Bản gốc V1');
    const v1SnapshotId = pubV1Json.snapshot.id as string;

    // 2. Lưu bản nháp (mode: 'draft') -> KHÔNG được ghi đè bản đang xuất bản công khai!
    const draftRes = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          mode: 'draft',
          siteConfig: {
            themeId: 'minimal',
            customTheme: { primary: '#0F172A', footerStyle: 'compact' },
            blocks: [
              {
                instanceId: 'blk_hero_draft',
                type: 'hero',
                enabled: true,
                variant: 'minimal_compact',
                props: { title: 'Tiêu đề bản Nháp' },
              },
            ],
          },
        }),
      }),
    );
    expect(draftRes.status).toBe(200);
    const draftJson = await draftRes.json();
    expect(draftJson.mode).toBe('draft');
    expect(draftJson.draft.siteConfig.themeId).toBe('minimal');

    // Đọc getCmsState() (bản công khai) vẫn phải là V1 (boutique)!
    const liveAfterDraft = await getCmsState();
    expect(liveAfterDraft.siteConfig.themeId).toBe('boutique');
    expect(liveAfterDraft.siteConfig.blocks?.[0]?.props.title).toBe('Tiêu đề bản V1');

    // /api/admin/state trả về cả siteConfig published lẫn draft
    const stateRes = await getAdminState(
      new Request('http://localhost/api/admin/state', { headers: adminHeaders() }),
    );
    expect(stateRes.status).toBe(200);
    const stateJson = await stateRes.json();
    expect(stateJson.siteConfig.themeId).toBe('boutique');
    expect(stateJson.draft.siteConfig.themeId).toBe('minimal');

    // 3. Hủy bản nháp (DELETE /api/admin/theme)
    const delDraftRes = await deleteAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'DELETE',
        headers: adminHeaders(),
      }),
    );
    expect(delDraftRes.status).toBe(200);
    expect(await delDraftRes.json()).toMatchObject({ discarded: true, draft: null });

    // 4. Xuất bản V2 rồi khôi phục V1 qua /api/admin/theme/snapshots
    const pubV2 = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          mode: 'publish',
          snapshotLabel: 'Bản mùa hè V2',
          siteConfig: {
            themeId: 'homestay',
            customTheme: { primary: '#A84B32', footerStyle: 'compact' },
          },
        }),
      }),
    );
    expect(pubV2.status).toBe(200);

    const listSnapsRes = await getAdminThemeSnapshots(
      new Request('http://localhost/api/admin/theme/snapshots', { headers: adminHeaders() }),
    );
    expect(listSnapsRes.status).toBe(200);
    const listSnapsJson = await listSnapsRes.json();
    expect(listSnapsJson.snapshots.length).toBeGreaterThanOrEqual(2);

    // Khôi phục V1 vào nháp (live vẫn là V2 homestay)
    const restoreDraftRes = await postAdminThemeSnapshots(
      new Request('http://localhost/api/admin/theme/snapshots', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({ snapshotId: v1SnapshotId, mode: 'draft' }),
      }),
    );
    expect(restoreDraftRes.status).toBe(200);
    const restoreDraftJson = await restoreDraftRes.json();
    expect(restoreDraftJson.mode).toBe('draft');
    expect(restoreDraftJson.draft.siteConfig.themeId).toBe('boutique');
    expect((await getCmsState()).siteConfig.themeId).toBe('homestay');

    // Khôi phục V1 & Xuất bản ngay
    const restorePubRes = await postAdminThemeSnapshots(
      new Request('http://localhost/api/admin/theme/snapshots', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({ snapshotId: v1SnapshotId, mode: 'publish' }),
      }),
    );
    expect(restorePubRes.status).toBe(200);
    expect((await getCmsState()).siteConfig.themeId).toBe('boutique');

    // Snapshot không tồn tại -> 404
    const missingSnapRes = await postAdminThemeSnapshots(
      new Request('http://localhost/api/admin/theme/snapshots', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({ snapshotId: 'snap_does_not_exist', mode: 'draft' }),
      }),
    );
    expect(missingSnapRes.status).toBe(404);

    // 5. Saved Theme Presets API (chặn 401 khi chưa đăng nhập + lưu/đọc sạch)
    const unauthPresetRes = await getAdminThemePresets(
      new Request('http://localhost/api/admin/theme/presets'),
    );
    expect(unauthPresetRes.status).toBe(401);

    const savePresetsRes = await putAdminThemePresets(
      new Request('http://localhost/api/admin/theme/presets', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          presets: [
            {
              id: 'preset_tet_2027',
              name: 'Tết Ấm Áp 2027',
              description: 'Đỏ trầm và vàng đồng',
              baseThemeId: 'boutique',
              overrides: {
                primary: '#7F1D1D',
                accent: 'invalid;color', // bị lọc bỏ
                fontPairing: 'luxury_cormorant',
              },
            },
          ],
        }),
      }),
    );
    expect(savePresetsRes.status).toBe(200);
    const savedPresetsJson = await savePresetsRes.json();
    expect(savedPresetsJson.presets).toHaveLength(1);
    expect(savedPresetsJson.presets[0].overrides.primary).toBe('#7F1D1D');
    expect(savedPresetsJson.presets[0].overrides.accent).toBeUndefined();

    const getPresetsRes = await getAdminThemePresets(
      new Request('http://localhost/api/admin/theme/presets', { headers: adminHeaders() }),
    );
    expect(getPresetsRes.status).toBe(200);
    const getPresetsJson = await getPresetsRes.json();
    expect(getPresetsJson.presets[0].id).toBe('preset_tet_2027');
  });

  it('bảo vệ chống hồi quy: lưu Tab 4 / legacy PUT không làm xuất bản nháp Studio, lọc locationCode chặt & kiểm tra delta postMessage', async () => {
    // 1. Thiết lập bản published rõ ràng
    const pubBase = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          mode: 'publish',
          snapshotLabel: 'Baseline Live',
          siteConfig: {
            themeId: 'boutique',
            heroTitle: 'LIVE_PUBLISHED_HERO',
            contactPhone: '024 1111 1111',
            blocks: [
              {
                instanceId: 'blk_live_hero',
                type: 'hero',
                enabled: true,
                variant: 'full_bleed',
                props: { title: 'LIVE_PUBLISHED_HERO' },
              },
            ],
          },
        }),
      }),
    );
    expect(pubBase.status).toBe(200);

    // 2. Lưu bản nháp Studio chưa xuất bản
    const draftSave = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          mode: 'draft',
          siteConfig: {
            themeId: 'minimal',
            heroTitle: 'UNPUBLISHED_DRAFT',
            blocks: [
              {
                instanceId: 'blk_draft_hero',
                type: 'hero',
                enabled: true,
                variant: 'minimal_compact',
                props: { title: 'UNPUBLISHED_DRAFT' },
              },
            ],
          },
        }),
      }),
    );
    expect(draftSave.status).toBe(200);

    // 3. Gọi legacy PUT /api/admin/theme (không truyền mode) chỉ sửa contactPhone
    const legacyPut = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          siteConfig: { contactPhone: '024 2222 2222' },
        }),
      }),
    );
    expect(legacyPut.status).toBe(200);

    // Xác nhận bản published KHÔNG dính 'UNPUBLISHED_DRAFT' và draft vẫn còn nguyên
    const liveAfterLegacy = await getCmsState();
    expect(liveAfterLegacy.siteConfig.contactPhone).toBe('024 2222 2222');
    expect(liveAfterLegacy.siteConfig.heroTitle).toBe('LIVE_PUBLISHED_HERO');
    expect(liveAfterLegacy.siteConfig.themeId).toBe('boutique');
    expect(liveAfterLegacy.siteConfig.blocks?.[0]?.props.title).toBe('LIVE_PUBLISHED_HERO');

    const wsAfterLegacy = await getStudioWorkspaceData();
    expect(wsAfterLegacy.draft).not.toBeNull();
    expect(wsAfterLegacy.draft?.siteConfig.heroTitle).toBe('UNPUBLISHED_DRAFT');

    // 4. Gọi mode: 'brand' (từ Tab 4) -> cũng không được đụng hay xuất bản draft
    const brandPut = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          mode: 'brand',
          siteConfig: { contactPhone: '024 3333 3333' },
        }),
      }),
    );
    expect(brandPut.status).toBe(200);
    const liveAfterBrand = await getCmsState();
    expect(liveAfterBrand.siteConfig.contactPhone).toBe('024 3333 3333');
    expect(liveAfterBrand.siteConfig.heroTitle).toBe('LIVE_PUBLISHED_HERO');
    expect((await getStudioWorkspaceData()).draft?.siteConfig.heroTitle).toBe('UNPUBLISHED_DRAFT');

    // 5. Lọc chặt locationCode (/^[A-Z0-9_-]{1,24}$/) và giới hạn tối đa 50 cơ sở
    const locPayload: Record<string, { themeId: string }> = {
      '../HN': { themeId: 'minimal' },
      'HN/EVIL': { themeId: 'minimal' },
      'BAD CODE': { themeId: 'minimal' },
      ['A'.repeat(30)]: { themeId: 'minimal' },
    };
    for (let i = 1; i <= 60; i++) {
      locPayload[`LOC_${i}`] = { themeId: 'homestay' };
    }

    const locSave = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          siteConfig: {},
          locationThemes: locPayload,
        }),
      }),
    );
    expect(locSave.status).toBe(200);
    const locJson = await locSave.json();
    const keys = Object.keys(locJson.locationThemes as Record<string, unknown>);
    expect(keys).toHaveLength(MAX_LOCATION_THEMES);
    expect(keys.some((k) => k.includes('/') || k.includes(' ') || k.includes('.'))).toBe(false);
    expect(locJson.locationThemes.LOC_1.themeId).toBe('homestay');

    // 6. Kiểm tra protocol guard delta === -1 | 1 cho postMessage move
    expect(
      isStudioPreviewMessage({
        type: 'CMS_STUDIO_ACTION',
        action: 'move',
        instanceId: 'blk_1',
        delta: -1,
      }),
    ).toBe(true);
    expect(
      isStudioPreviewMessage({
        type: 'CMS_STUDIO_ACTION',
        action: 'move',
        instanceId: 'blk_1',
        delta: 1,
      }),
    ).toBe(true);
    expect(
      isStudioPreviewMessage({
        type: 'CMS_STUDIO_ACTION',
        action: 'move',
        instanceId: 'blk_1',
        delta: 2,
      }),
    ).toBe(false);
    expect(
      isStudioPreviewMessage({
        type: 'CMS_STUDIO_ACTION',
        action: 'move',
        instanceId: 'blk_1',
      }),
    ).toBe(false);
  });
});

describe('Design Token System (W3C DTCG 2025.10 + OKLCH + shadcn/ui) & Header/Footer Builder', () => {
  it('chuyển đổi OKLCH <-> Hex chính xác, gamut-clamp không NaN & generateShadcnPaletteFromSeed đạt WCAG AA cả Light/Dark', () => {
    const samples = ['#234232', '#B57B3C', '#A84B32', '#C99352', '#0F172A', '#F8F5EF', '#000000', '#FFFFFF'];
    for (const hex of samples) {
      const oklch = hexToOklch(hex);
      expect(Number.isFinite(oklch.l)).toBe(true);
      expect(Number.isFinite(oklch.c)).toBe(true);
      expect(Number.isFinite(oklch.h)).toBe(true);
      expect(oklch.l).toBeGreaterThanOrEqual(0);
      expect(oklch.l).toBeLessThanOrEqual(1);
      expect(oklch.c).toBeGreaterThanOrEqual(0);
      expect(oklch.h).toBeGreaterThanOrEqual(0);
      expect(oklch.h).toBeLessThan(360);

      const roundTripped = oklchToHex(oklch.l, oklch.c, oklch.h);
      expect(roundTripped).toMatch(/^#[0-9A-F]{6}$/);
      // Cho phép sai số ±1 byte mỗi kênh màu do làm tròn sRGB 8-bit
      for (const offset of [1, 3, 5]) {
        const a = Number.parseInt(hex.slice(offset, offset + 2), 16);
        const b = Number.parseInt(roundTripped.slice(offset, offset + 2), 16);
        expect(Math.abs(a - b)).toBeLessThanOrEqual(1);
      }

      const css = formatOklchCss(oklch);
      expect(css).toMatch(/^oklch\(\d+\.\d{3} \d+\.\d{3} \d+\.\d\)$/);
      expect(parseOklchCss(css)).not.toBeNull();
    }

    // Gamut clamping cho chroma vượt ngoài sRGB -> không NaN, vẫn ra hex hợp lệ
    const clamped = oklchToHex(0.7, 0.45, 145);
    expect(clamped).toMatch(/^#[0-9A-F]{6}$/);
    const clampedOklch = hexToOklch(clamped);
    expect(Math.abs(clampedOklch.h - 145)).toBeLessThan(15);

    // Sinh bảng màu WCAG AA từ nhiều brand seed ở cả 2 chế độ light & dark
    const seeds = ['#234232', '#E11D48', '#FACC15', '#777777', '#050505', '#1D4ED8'];
    for (const seed of seeds) {
      for (const mode of ['light', 'dark'] as const) {
        const palette = generateShadcnPaletteFromSeed(seed, mode, '#B57B3C');
        expect(palette.colorMode).toBe(mode);
        expect(isWcagAaPass(palette.ink!, palette.bg!)).toBe(true);
        expect(isWcagAaPass(palette.ink!, palette.surface!)).toBe(true);
        expect(isWcagAaPass(palette.ink!, palette.surfaceAlt!)).toBe(true);
        expect(isWcagAaPass(palette.primaryInk!, palette.primary!)).toBe(true);
        expect(isWcagAaPass(palette.accentInk!, palette.accent!)).toBe(true);
        expect(isWcagAaPass(palette.muted!, palette.bg!)).toBe(true);
        expect(palette.ring).toBe(palette.primary);
        expect(palette.destructive).toMatch(/^#[0-9A-F]{6}$/);
        expect(palette.success).toMatch(/^#[0-9A-F]{6}$/);
        expect(palette.warning).toMatch(/^#[0-9A-F]{6}$/);
      }
    }
  });

  it('xuất/nhập W3C DTCG 2025.10 (hỗ trợ oklch() và #RRGGBB), tương thích Legacy JSON và chặn prototype pollution / input xấu', () => {
    const dtcg = exportThemeToDtcgJson(THEME_PRESETS.nocturne, {
      name: 'Indochine Đêm Test',
      description: 'Export test',
    });
    expect(dtcg.$schema).toBe('https://tr.designtokens.org/format/');
    expect(dtcg.color.semantic.primary.$type).toBe('color');
    expect(dtcg.color.semantic.primary.$value).toBe('#C99352');
    expect(dtcg.color.semantic.primary.$extensions?.['com.the18thplace.oklch']).toMatch(/^oklch\(/);
    expect(dtcg.layout.colorMode.$value).toBe('dark');

    // Nhập lại file DTCG vừa xuất
    const reimported = importThemeFromDtcgJson(dtcg);
    expect(reimported.ok).toBe(true);
    if (reimported.ok) {
      expect(reimported.format).toBe('w3c_dtcg');
      expect(reimported.themeId).toBe('nocturne');
      expect(reimported.customTheme.primary).toBe('#C99352');
      expect(reimported.customTheme.colorMode).toBe('dark');
      expect(reimported.customTheme.fontPairing).toBe('luxury_cormorant');
      expect(reimported.importedCount).toBeGreaterThanOrEqual(15);
    }

    // Nhập W3C DTCG có giá trị oklch(...) trực tiếp
    const oklchDtcg = {
      $schema: 'https://tr.designtokens.org/format/',
      color: {
        semantic: {
          background: { $type: 'color', $value: 'oklch(0.970 0.010 90.0)' },
          primary: { $type: 'color', $value: 'oklch(0.352 0.044 156.2)' },
          destructive: { $type: 'color', $value: '#DC2626' },
        },
      },
      layout: {
        colorMode: { $type: 'string', $value: 'light' },
      },
    };
    const oklchRes = importThemeFromDtcgJson(oklchDtcg);
    expect(oklchRes.ok).toBe(true);
    if (oklchRes.ok) {
      expect(oklchRes.format).toBe('w3c_dtcg');
      expect(oklchRes.customTheme.bg).toMatch(/^#[0-9A-F]{6}$/);
      expect(oklchRes.customTheme.primary).toMatch(/^#[0-9A-F]{6}$/);
      expect(oklchRes.customTheme.destructive).toBe('#DC2626');
    }

    // Tương thích CMS Legacy JSON
    const legacyRes = importThemeFromDtcgJson({
      baseThemeId: 'homestay',
      overrides: { primary: '#A84B32', radius: 'pill' },
    });
    expect(legacyRes.ok).toBe(true);
    if (legacyRes.ok) {
      expect(legacyRes.format).toBe('legacy_cms');
      expect(legacyRes.themeId).toBe('homestay');
      expect(legacyRes.customTheme.primary).toBe('#A84B32');
      expect(legacyRes.customTheme.radius).toBe('pill');
    }

    // Chặn primitive, null, array, prototype pollution
    expect(importThemeFromDtcgJson(null).ok).toBe(false);
    expect(importThemeFromDtcgJson('str').ok).toBe(false);
    expect(importThemeFromDtcgJson(123).ok).toBe(false);
    expect(importThemeFromDtcgJson([]).ok).toBe(false);
    expect(importThemeFromDtcgJson({}).ok).toBe(false);

    const polluted = JSON.parse('{"__proto__": {"polluted": true}, "color": {"semantic": {"primary": {"$type": "color", "$value": "#234232"}}}}');
    expect(importThemeFromDtcgJson(polluted).ok).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(importThemeFromDtcgJson({ constructor: { prototype: {} }, themeId: 'boutique' }).ok).toBe(false);
  });

  it('themeToCssVariables xuất đủ biến shadcn/ui & --theme-* cho preset Dark Mode nocturne', () => {
    const resolved = resolveEffectiveTheme({ themeId: 'nocturne', customTheme: {} });
    expect(resolved.colorMode).toBe('dark');
    expect(resolved.bg).toBe('#121613');

    const vars = themeToCssVariables(resolved);
    expect(vars['--background']).toBe('#121613');
    expect(vars['--foreground']).toBe('#F4F0E8');
    expect(vars['--card']).toBe('#1A201C');
    expect(vars['--primary']).toBe('#C99352');
    expect(vars['--primary-foreground']).toBe('#141814');
    expect(vars['--accent']).toBe('#5E9B76');
    expect(vars['--accent-foreground']).toBe('#0E1712');
    expect(vars['--destructive']).toBe('#EF4444');
    expect(vars['--success']).toBe('#22C55E');
    expect(vars['--warning']).toBe('#F59E0B');
    expect(vars['--ring']).toBe('#C99352');
    expect(vars['--border']).toBe('#2E3831');
    expect(vars['--input']).toBe('#2E3831');
    expect(vars['--radius']).toBe('10px');
    expect(vars['--theme-accent-ink']).toBe('#0E1712');
    expect(vars['--theme-destructive']).toBe('#EF4444');
    expect(vars['--theme-success']).toBe('#22C55E');
    expect(vars['--theme-warning']).toBe('#F59E0B');
    expect(vars['--theme-ring']).toBe('#C99352');
  });

  it('làm sạch Header/Footer config: chặn XSS URL, giới hạn số lượng, format copyright & resolve overlay theo surfaceMode', () => {
    const cleanHeader = sanitizeHeaderConfig({
      layout: 'two_tier_announcement',
      surfaceMode: 'dark_primary',
      logoUrl: 'javascript:alert(1)',
      logoHeightPx: 999,
      announcement: {
        enabled: true,
        badge: 'Mới',
        text: 'Ưu đãi mùa lễ',
        linkLabel: 'Xem ngay',
        linkHref: 'data:text/html,<script>',
      },
      navItems: [
        { id: 'ok1', label: 'Phòng nghỉ', href: '/phong' },
        { id: 'ok2', label: 'Tìm phòng', href: '#tim-phong' },
        { id: 'ok3', label: 'Hotline', href: 'tel:024 3825 1818' },
        { id: 'evil', label: 'XSS', href: 'javascript:alert(2)' },
        ...Array.from({ length: 15 }, (_, i) => ({
          id: `extra_${i}`,
          label: `Mục ${i}`,
          href: `/muc-${i}`,
        })),
      ],
      cta: {
        enabled: true,
        label: 'Đặt ngay',
        href: 'vbscript:msgbox(1)',
        style: 'accent',
      },
    });

    expect(cleanHeader.layout).toBe('two_tier_announcement');
    expect(cleanHeader.surfaceMode).toBe('dark_primary');
    expect(cleanHeader.logoUrl).toBe('');
    expect(cleanHeader.logoHeightPx).toBe(64);
    expect(cleanHeader.announcement.linkHref).toBe('');
    expect(cleanHeader.cta.href).toBe('');
    expect(cleanHeader.navItems).toHaveLength(MAX_HEADER_NAV_ITEMS);
    expect(cleanHeader.navItems.some((n) => n.href.includes('javascript:'))).toBe(false);
    expect(cleanHeader.navItems.some((n) => n.href === '#tim-phong')).toBe(true);
    expect(cleanHeader.navItems.some((n) => n.href === 'tel:02438251818')).toBe(true);

    const cleanFooter = sanitizeFooterConfig({
      layout: 'cta_split',
      tone: 'accent_dark',
      customBg: '#123; background:url(javascript:alert(1))',
      logoUrl: 'javascript:alert(1)',
      columns: Array.from({ length: 7 }, (_, c) => ({
        id: `c${c}`,
        heading: `Cột ${c}`,
        links: [
          { id: 'bad', label: 'Bad', href: 'javascript:alert(1)' },
          ...Array.from({ length: 12 }, (_, l) => ({
            id: `l${l}`,
            label: `Link ${l}`,
            href: `/link-${l}`,
          })),
        ],
      })),
      socials: {
        facebook: 'https://facebook.com/the18thplace',
        instagram: '/relative-not-allowed',
        tiktok: '#hash-not-allowed',
        youtube: 'javascript:alert(1)',
        zalo: 'https://zalo.me/123456',
      },
      ctaBanner: {
        enabled: true,
        title: 'Đặt phòng ngay',
        subtitle: 'Giá chuẩn LOM',
        buttonLabel: 'Xem phòng',
        buttonHref: '#tim-phong',
      },
      copyrightText: '© {year} {brand} Studio',
    });

    expect(cleanFooter.layout).toBe('cta_split');
    expect(cleanFooter.tone).toBe('accent_dark');
    expect(cleanFooter.customBg).toBe('');
    expect(cleanFooter.logoUrl).toBe('');
    expect(cleanFooter.columns).toHaveLength(MAX_FOOTER_COLUMNS);
    expect(cleanFooter.columns[0].links).toHaveLength(MAX_FOOTER_LINKS_PER_COLUMN);
    expect(cleanFooter.columns[0].links.some((l) => l.href.includes('javascript:'))).toBe(false);
    expect(cleanFooter.socials.facebook).toBe('https://facebook.com/the18thplace');
    expect(cleanFooter.socials.zalo).toBe('https://zalo.me/123456');
    expect(cleanFooter.socials.instagram).toBe('');
    expect(cleanFooter.socials.tiktok).toBe('');
    expect(cleanFooter.socials.youtube).toBe('');
    expect(cleanFooter.ctaBanner.buttonHref).toBe('#tim-phong');

    const year = String(new Date().getFullYear());
    expect(formatFooterCopyright(cleanFooter.copyrightText, 'The 18th Place')).toBe(
      `© ${year} The 18th Place Studio`,
    );

    // Kiểm tra isHeroFullBleedOverlay theo headerConfig.surfaceMode
    const heroBlocks: PageBlock[] = [
      { instanceId: 'h1', type: 'hero', enabled: true, variant: 'full_bleed', props: {} },
    ];
    expect(isHeroFullBleedOverlay(heroBlocks, THEME_PRESETS.boutique, { surfaceMode: 'auto' })).toBe(true);
    expect(isHeroFullBleedOverlay(heroBlocks, THEME_PRESETS.boutique, { surfaceMode: 'solid' })).toBe(false);
    expect(isHeroFullBleedOverlay(heroBlocks, THEME_PRESETS.boutique, { surfaceMode: 'tinted' })).toBe(false);
    expect(isHeroFullBleedOverlay(heroBlocks, THEME_PRESETS.boutique, { surfaceMode: 'dark_primary' })).toBe(false);
    expect(isHeroFullBleedOverlay(heroBlocks, THEME_PRESETS.minimal, { surfaceMode: 'auto' })).toBe(false);
    expect(isHeroFullBleedOverlay(heroBlocks, THEME_PRESETS.minimal, { surfaceMode: 'overlay' })).toBe(true);
  });

  it('API PUT /api/admin/theme lưu & khôi phục headerConfig/footerConfig trên draft, publish, locationThemes và cô lập khi mode=brand', async () => {
    // 1. Xuất bản V1 với header/footer chuẩn ban đầu
    const pubV1 = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          mode: 'publish',
          snapshotLabel: 'Chrome V1',
          siteConfig: {
            themeId: 'boutique',
            headerConfig: {
              layout: 'editorial_3col',
              surfaceMode: 'auto',
              navItems: [{ id: 'n1', label: 'Trang chủ', href: '/' }],
            },
            footerConfig: {
              layout: 'editorial_giant',
              tone: 'surface_alt',
            },
          },
          locationThemes: {
            HN: {
              themeId: 'nocturne',
              headerConfig: { layout: 'minimal_glass', surfaceMode: 'overlay' },
              footerConfig: { layout: 'minimal_compact', tone: 'accent_dark' },
            },
          },
        }),
      }),
    );
    expect(pubV1.status).toBe(200);
    const pubV1Json = await pubV1.json();
    const v1SnapId = pubV1Json.snapshot.id as string;
    expect(pubV1Json.siteConfig.headerConfig.layout).toBe('editorial_3col');
    expect(pubV1Json.siteConfig.footerConfig.layout).toBe('editorial_giant');
    expect(pubV1Json.locationThemes.HN.themeId).toBe('nocturne');
    expect(pubV1Json.locationThemes.HN.headerConfig.layout).toBe('minimal_glass');
    expect(pubV1Json.locationThemes.HN.footerConfig.layout).toBe('minimal_compact');

    // 2. Lưu bản nháp với two_tier_announcement & cta_split + socials
    const draftRes = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          mode: 'draft',
          siteConfig: {
            themeId: 'nocturne',
            headerConfig: {
              layout: 'two_tier_announcement',
              surfaceMode: 'dark_primary',
              announcement: { enabled: true, badge: 'SALE', text: 'Giảm 20%', linkLabel: 'Xem', linkHref: '/phong' },
            },
            footerConfig: {
              layout: 'cta_split',
              tone: 'accent_dark',
              socials: { facebook: 'https://facebook.com/draft18' },
            },
          },
        }),
      }),
    );
    expect(draftRes.status).toBe(200);

    // Live state vẫn là V1, draft là nocturne + two_tier_announcement + cta_split
    const liveDuringDraft = await getCmsState();
    expect(liveDuringDraft.siteConfig.themeId).toBe('boutique');
    expect(liveDuringDraft.siteConfig.headerConfig?.layout).toBe('editorial_3col');
    expect(liveDuringDraft.siteConfig.footerConfig?.layout).toBe('editorial_giant');

    const ws = await getStudioWorkspaceData();
    expect(ws.draft?.siteConfig.themeId).toBe('nocturne');
    expect(ws.draft?.siteConfig.headerConfig?.layout).toBe('two_tier_announcement');
    expect(ws.draft?.siteConfig.footerConfig?.layout).toBe('cta_split');
    expect(ws.draft?.siteConfig.footerConfig?.socials.facebook).toBe('https://facebook.com/draft18');

    // 3. mode: 'brand' KHÔNG được làm xuất bản nháp hoặc mất headerConfig/footerConfig đang live
    const brandSave = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          mode: 'brand',
          siteConfig: {
            brandName: 'The 18th Place Updated Brand',
          },
        }),
      }),
    );
    expect(brandSave.status).toBe(200);
    const liveAfterBrand = await getCmsState();
    expect(liveAfterBrand.siteConfig.brandName).toBe('The 18th Place Updated Brand');
    expect(liveAfterBrand.siteConfig.themeId).toBe('boutique');
    expect(liveAfterBrand.siteConfig.headerConfig?.layout).toBe('editorial_3col');
    expect((await getStudioWorkspaceData()).draft?.siteConfig.headerConfig?.layout).toBe(
      'two_tier_announcement',
    );

    // 4. Xuất bản V2 với layout mới rồi khôi phục snapshot V1 -> giữ nguyên header/footer của V1
    const pubV2 = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          mode: 'publish',
          snapshotLabel: 'Chrome V2',
          siteConfig: {
            themeId: 'minimal',
            headerConfig: { layout: 'centered_logo', surfaceMode: 'tinted' },
            footerConfig: { layout: 'multi_column', tone: 'paper' },
          },
        }),
      }),
    );
    expect(pubV2.status).toBe(200);
    expect((await getCmsState()).siteConfig.headerConfig?.layout).toBe('centered_logo');

    const restoreRes = await postAdminThemeSnapshots(
      new Request('http://localhost/api/admin/theme/snapshots', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({ snapshotId: v1SnapId, mode: 'publish' }),
      }),
    );
    expect(restoreRes.status).toBe(200);
    const restoredLive = await getCmsState();
    expect(restoredLive.siteConfig.headerConfig?.layout).toBe('editorial_3col');
    expect(restoredLive.siteConfig.footerConfig?.layout).toBe('editorial_giant');
    expect(restoredLive.locationThemes.HN.headerConfig?.layout).toBe('minimal_glass');
  });

  it('chống hồi quy Major-2/4 & Minor-1/3: seed WCAG AA khắc nghiệt, khôi phục snapshot về Header/Footer mặc định, DTCG radius.preset string & parseOklchCss grad', async () => {
    // 1. Major-2: Kiểm tra seed khắc nghiệt & vô sắc (#FACC15, #39FF14, #FFFFFF, #000000, #808080) ở cả Light & Dark
    const harshSeeds = ['#FACC15', '#39FF14', '#FFFFFF', '#000000', '#808080'];
    for (const seed of harshSeeds) {
      for (const mode of ['light', 'dark'] as const) {
        const pal = generateShadcnPaletteFromSeed(seed, mode);
        expect(isWcagAaPass(pal.ink!, pal.bg!)).toBe(true);
        expect(isWcagAaPass(pal.ink!, pal.surface!)).toBe(true);
        expect(isWcagAaPass(pal.ink!, pal.surfaceAlt!)).toBe(true);
        expect(isWcagAaPass(pal.muted!, pal.bg!)).toBe(true);
        expect(isWcagAaPass(pal.muted!, pal.surface!)).toBe(true);
        expect(isWcagAaPass(pal.muted!, pal.surfaceAlt!)).toBe(true);
        expect(isWcagAaPass(pal.primaryInk!, pal.primary!)).toBe(true);
        expect(isWcagAaPass(pal.primary!, pal.bg!)).toBe(true);
        expect(isWcagAaPass(pal.primary!, pal.surface!)).toBe(true);
        expect(isWcagAaPass(pal.primary!, pal.surfaceAlt!)).toBe(true);
        expect(isWcagAaPass(pal.accentInk!, pal.accent!)).toBe(true);
        expect(isWcagAaPass(pal.accent!, pal.bg!)).toBe(true);
        expect(isWcagAaPass(pal.accent!, pal.surface!)).toBe(true);
        expect(isWcagAaPass(pal.accent!, pal.surfaceAlt!)).toBe(true);

        if (seed === '#000000' || seed === '#808080' || seed === '#FFFFFF') {
          expect(hexToOklch(pal.primary!).c).toBeLessThanOrEqual(0.01);
          expect(hexToOklch(pal.bg!).c).toBeLessThanOrEqual(0.01);
          expect(hexToOklch(pal.accent!).c).toBeLessThanOrEqual(0.01);
        }
      }
    }

    // 2. Minor-1 & Minor-3: Warning light presets >= 4.5:1, DTCG radius.preset = 'string', parseOklchCss chặt + grad
    for (const lightId of ['boutique', 'homestay', 'minimal'] as const) {
      const preset = THEME_PRESETS[lightId];
      expect(isWcagAaPass(preset.warning, preset.surface)).toBe(true);
      expect(isWcagAaPass(preset.warning, preset.bg)).toBe(true);
    }
    const dtcg = exportThemeToDtcgJson(THEME_PRESETS.boutique);
    expect(dtcg.dimension.radius.preset.$type).toBe('string');
    expect(dtcg.dimension.radius.sm.$type).toBe('dimension');
    expect(dtcg.dimension.radius.md.$type).toBe('dimension');
    expect(dtcg.dimension.radius.lg.$type).toBe('dimension');

    expect(parseOklchCss('oklch(% % deg)')).toBeNull();
    expect(parseOklchCss('oklch(0.5 % 120deg)')).toBeNull();
    expect(parseOklchCss('oklch(0.5 0.1 deg)')).toBeNull();
    const gradParsed = parseOklchCss('oklch(70% 25% 200grad)');
    expect(gradParsed).not.toBeNull();
    expect(gradParsed!.l).toBeCloseTo(0.7, 5);
    expect(gradParsed!.c).toBeCloseTo(0.1, 5);
    expect(gradParsed!.h).toBeCloseTo(180, 5);

    // 3. Major-4: Snapshot V1 có Header/Footer mặc định (undefined) -> sửa & publish V2 -> khôi phục V1 không rò rỉ V2
    const pubDefaultV1 = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          mode: 'publish',
          snapshotLabel: 'Chrome Mac Dinh V1',
          siteConfig: {
            themeId: 'boutique',
            headerConfig: null,
            footerConfig: null,
          },
        }),
      }),
    );
    expect(pubDefaultV1.status).toBe(200);
    const v1Json = await pubDefaultV1.json();
    expect(v1Json.siteConfig.headerConfig).toBeUndefined();
    expect(v1Json.siteConfig.footerConfig).toBeUndefined();
    const defaultSnapId = v1Json.snapshot.id as string;

    const pubCustomV2 = await putAdminTheme(
      new Request('http://localhost/api/admin/theme', {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({
          mode: 'publish',
          snapshotLabel: 'Chrome Tuy Chinh V2',
          siteConfig: {
            themeId: 'nocturne',
            headerConfig: { layout: 'two_tier_announcement', surfaceMode: 'dark_primary' },
            footerConfig: { layout: 'cta_split', tone: 'accent_dark' },
          },
        }),
      }),
    );
    expect(pubCustomV2.status).toBe(200);
    expect((await getCmsState()).siteConfig.headerConfig?.layout).toBe('two_tier_announcement');

    // Khi đọc danh sách snapshots, V1 KHÔNG bị rò rỉ headerConfig/footerConfig từ V2 đang live
    const wsBeforeRestore = await getStudioWorkspaceData();
    const readV1 = wsBeforeRestore.snapshots.find((s) => s.id === defaultSnapId);
    expect(readV1).toBeDefined();
    expect(readV1?.siteConfig.headerConfig).toBeUndefined();
    expect(readV1?.siteConfig.footerConfig).toBeUndefined();

    // Khôi phục V1 vào Nháp -> Nháp phải quay về undefined
    const restoreDraftRes = await postAdminThemeSnapshots(
      new Request('http://localhost/api/admin/theme/snapshots', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({ snapshotId: defaultSnapId, mode: 'draft' }),
      }),
    );
    expect(restoreDraftRes.status).toBe(200);
    const restoreDraftJson = await restoreDraftRes.json();
    expect(restoreDraftJson.draft.siteConfig.headerConfig).toBeUndefined();
    expect(restoreDraftJson.draft.siteConfig.footerConfig).toBeUndefined();

    // Khôi phục V1 & Xuất bản -> Bản live phải quay về undefined
    const restorePubRes = await postAdminThemeSnapshots(
      new Request('http://localhost/api/admin/theme/snapshots', {
        method: 'POST',
        headers: adminHeaders(),
        body: JSON.stringify({ snapshotId: defaultSnapId, mode: 'publish' }),
      }),
    );
    expect(restorePubRes.status).toBe(200);
    const liveAfterRestore = await getCmsState();
    expect(liveAfterRestore.siteConfig.headerConfig).toBeUndefined();
    expect(liveAfterRestore.siteConfig.footerConfig).toBeUndefined();
  });
});

describe('Khóa cứng LOM_LOCATION_CODE (Hướng A: 1 CMS = 1 Địa điểm)', () => {
  const prevLocationCode = process.env.LOM_LOCATION_CODE;
  const prevApiBase = process.env.LOM_API_BASE;
  const prevProxySecret = process.env.LOM_PROXY_SECRET;

  afterEach(() => {
    if (prevLocationCode === undefined) delete process.env.LOM_LOCATION_CODE;
    else process.env.LOM_LOCATION_CODE = prevLocationCode;

    if (prevApiBase === undefined) delete process.env.LOM_API_BASE;
    else process.env.LOM_API_BASE = prevApiBase;

    if (prevProxySecret === undefined) delete process.env.LOM_PROXY_SECRET;
    else process.env.LOM_PROXY_SECRET = prevProxySecret;

    clearLockedLocationCache();
    vi.restoreAllMocks();
  });

  it('chỉ trả dữ liệu của LOM_LOCATION_CODE và chặn chéo cơ sở ở mọi route /api/lom/*', async () => {
    process.env.LOM_LOCATION_CODE = 'hn';
    clearLockedLocationCache();

    expect(getLockedLocationCode()).toBe('HN');
    expect(isSingleLocationLocked()).toBe(true);

    // 1. /api/lom/catalog không truyền params -> chỉ trả về cơ sở HN, không có DL
    const catRes = await getPublicCatalog(new Request('http://localhost/api/lom/catalog'));
    expect(catRes.status).toBe(200);
    const catJson = await catRes.json();
    expect(catJson.locations).toHaveLength(1);
    expect(catJson.locations[0].code).toBe('HN');

    // 2. /api/lom/catalog?locationCode=DL -> chặn 404 location_not_available
    const catCrossCodeRes = await getPublicCatalog(
      new Request('http://localhost/api/lom/catalog?locationCode=DL'),
    );
    expect(catCrossCodeRes.status).toBe(404);
    expect(await catCrossCodeRes.json()).toMatchObject({ error: 'location_not_available' });

    // 3. /api/lom/catalog?locationId=<DL> -> chặn 403 location_not_available
    const catCrossIdRes = await getPublicCatalog(
      new Request(`http://localhost/api/lom/catalog?locationId=${DEMO_LOCATION_DL_ID}`),
    );
    expect(catCrossIdRes.status).toBe(403);
    expect(await catCrossIdRes.json()).toMatchObject({ error: 'location_not_available' });

    // 4. /api/lom/availability với DL -> chặn 403; với HN -> 200
    const availCrossRes = await getPublicAvailability(
      new Request(
        `http://localhost/api/lom/availability?locationId=${DEMO_LOCATION_DL_ID}&checkIn=2028-06-10&checkOut=2028-06-12&guests=2`,
      ),
    );
    expect(availCrossRes.status).toBe(403);
    expect(await availCrossRes.json()).toMatchObject({ error: 'location_not_available' });

    const availOkRes = await getPublicAvailability(
      new Request(
        `http://localhost/api/lom/availability?locationId=${DEMO_LOCATION_HN_ID}&checkIn=2028-06-10&checkOut=2028-06-12&guests=2`,
      ),
    );
    expect(availOkRes.status).toBe(200);

    // 5. /api/lom/calendar với DL -> chặn 403; với HN -> 200
    const calCrossRes = await getPublicCalendar(
      new Request(
        `http://localhost/api/lom/calendar?locationId=${DEMO_LOCATION_DL_ID}&spaceId=${DEMO_SPACE_DL_201_ID}&from=2028-06-10&to=2028-06-20`,
      ),
    );
    expect(calCrossRes.status).toBe(403);
    expect(await calCrossRes.json()).toMatchObject({ error: 'location_not_available' });

    const calOkRes = await getPublicCalendar(
      new Request(
        `http://localhost/api/lom/calendar?locationId=${DEMO_LOCATION_HN_ID}&spaceId=${DEMO_SPACE_HN_101_ID}&from=2028-06-10&to=2028-06-20`,
      ),
    );
    expect(calOkRes.status).toBe(200);

    // 6. POST /api/lom/quote với DL -> chặn 403; với HN -> 200
    const quoteCrossRes = await postPublicQuote(
      new Request('http://localhost/api/lom/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: DEMO_LOCATION_DL_ID,
          spaceIds: [DEMO_SPACE_DL_201_ID],
          checkIn: '2028-06-10',
          checkOut: '2028-06-12',
          guestCount: 2,
        }),
      }),
    );
    expect(quoteCrossRes.status).toBe(403);
    expect(await quoteCrossRes.json()).toMatchObject({ error: 'location_not_available' });

    const quoteOkRes = await postPublicQuote(
      new Request('http://localhost/api/lom/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: DEMO_LOCATION_HN_ID,
          spaceIds: [DEMO_SPACE_HN_101_ID],
          checkIn: '2028-06-10',
          checkOut: '2028-06-12',
          guestCount: 2,
        }),
      }),
    );
    expect(quoteOkRes.status).toBe(200);

    // 7. POST /api/lom/bookings với DL -> chặn 403; với HN -> 201
    const bookCrossRes = await postPublicBooking(
      new Request('http://localhost/api/lom/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'option-a-cross-test-1',
        },
        body: JSON.stringify({
          locationId: DEMO_LOCATION_DL_ID,
          spaceIds: [DEMO_SPACE_DL_201_ID],
          checkIn: '2028-06-10',
          checkOut: '2028-06-12',
          guestCount: 2,
          customerName: 'Nguyen Van A',
          customerPhone: '0901234567',
        }),
      }),
    );
    expect(bookCrossRes.status).toBe(403);
    expect(await bookCrossRes.json()).toMatchObject({ error: 'location_not_available' });

    const bookOkRes = await postPublicBooking(
      new Request('http://localhost/api/lom/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'option-a-ok-test-1',
        },
        body: JSON.stringify({
          locationId: DEMO_LOCATION_HN_ID,
          spaceIds: [DEMO_SPACE_HN_101_ID],
          checkIn: '2028-06-10',
          checkOut: '2028-06-12',
          guestCount: 2,
          customerName: 'Nguyen Van A',
          customerPhone: '0901234567',
        }),
      }),
    );
    expect(bookOkRes.status).toBe(201);

    // 8. Admin /api/admin/rooms/[lomSpaceId] không thể lưu nội dung phòng thuộc cơ sở khác
    const roomCrossRes = await putAdminRoom(
      new Request(`http://localhost/api/admin/rooms/${DEMO_SPACE_DL_201_ID}`, {
        method: 'PUT',
        headers: adminHeaders(),
        body: JSON.stringify({ customTitle: 'Không hợp lệ' }),
      }),
      { params: Promise.resolve({ lomSpaceId: DEMO_SPACE_DL_201_ID }) },
    );
    expect(roomCrossRes.status).toBe(403);
    expect(await roomCrossRes.json()).toMatchObject({ error: 'room_not_in_lom_catalog' });
  });

  it('trích xuất đúng IPv4/IPv6 hợp lệ, bỏ qua chuỗi độc hại và chuyển tiếp qua header proxy khi có LOM_PROXY_SECRET', async () => {
    expect(isValidIpAddress('203.0.113.42')).toBe(true);
    expect(isValidIpAddress('2001:db8::1')).toBe(true);
    expect(isValidIpAddress('::ffff:192.0.2.1')).toBe(true);
    expect(isValidIpAddress('999.0.0.1')).toBe(false);
    expect(isValidIpAddress('1.2.3.4\r\nX-Injected: true')).toBe(false);
    expect(isValidIpAddress('not-an-ip')).toBe(false);

    const reqValid = new Request('http://localhost/api/lom/catalog', {
      headers: {
        'x-forwarded-for': '198.51.100.77, 10.0.0.1',
      },
    });
    expect(extractVisitorIp(reqValid)).toBe('198.51.100.77');

    const reqIpv6 = new Request('http://localhost/api/lom/catalog', {
      headers: {
        'cf-connecting-ip': '2001:db8:85a3::8a2e:370:7334',
      },
    });
    expect(extractVisitorIp(reqIpv6)).toBe('2001:db8:85a3::8a2e:370:7334');

    const reqInvalid = new Request('http://localhost/api/lom/catalog', {
      headers: {
        'x-forwarded-for': 'spoofed-host, 10.0.0.1',
        'x-real-ip': '203.0.113.9',
      },
    });
    expect(extractVisitorIp(reqInvalid)).toBe('203.0.113.9');

    // Kiểm tra fetchLomCatalog chuyển tiếp x-lom-proxy-secret & x-lom-client-ip tới LOM_API_BASE
    process.env.LOM_API_BASE = 'https://lom.example.test/functions/v1/public-booking';
    process.env.LOM_LOCATION_CODE = 'HN';
    process.env.LOM_PROXY_SECRET = 'super-proxy-secret';
    clearLockedLocationCache();

    const capturedHeaders: Array<{ secret: string | null; clientIp: string | null }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      const h = new Headers(init?.headers);
      capturedHeaders.push({
        secret: h.get('x-lom-proxy-secret'),
        clientIp: h.get('x-lom-client-ip'),
      });
      return new Response(
        JSON.stringify({
          generatedAt: '2026-12-07T00:00:00Z',
          catalogVersion: 'v1',
          locations: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    await getPublicCatalog(
      new Request('http://localhost/api/lom/catalog', {
        headers: { 'x-forwarded-for': '203.0.113.88, 10.0.0.2' },
      }),
    );

    expect(capturedHeaders).toHaveLength(1);
    expect(capturedHeaders[0]).toEqual({
      secret: 'super-proxy-secret',
      clientIp: '203.0.113.88',
    });
  });

  it('tận dụng cache 60s cho lockedLocationIdCache khi bị dò tìm chéo cơ sở liên tiếp', async () => {
    process.env.LOM_API_BASE = 'https://lom.example.test/functions/v1/public-booking';
    process.env.LOM_LOCATION_CODE = 'HN';
    clearLockedLocationCache();

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(
        JSON.stringify({
          generatedAt: '2026-12-07T00:00:00Z',
          catalogVersion: 'v1',
          locations: [
            {
              id: DEMO_LOCATION_HN_ID,
              code: 'HN',
              name: 'Ha Noi',
              spaces: [],
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const probeUrl = `http://localhost/api/lom/availability?locationId=${DEMO_LOCATION_DL_ID}&checkIn=2028-06-10&checkOut=2028-06-12&guests=2`;
    const res1 = await getPublicAvailability(new Request(probeUrl));
    expect(res1.status).toBe(403);
    expect(await res1.json()).toMatchObject({ error: 'location_not_available' });

    const res2 = await getPublicAvailability(new Request(probeUrl));
    expect(res2.status).toBe(403);
    expect(await res2.json()).toMatchObject({ error: 'location_not_available' });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});

