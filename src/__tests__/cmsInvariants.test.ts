import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
import { GET as getPublicCatalog } from '@/app/api/lom/catalog/route';
import { GET as getPublicCalendar } from '@/app/api/lom/calendar/route';
import { POST as postPublicQuote } from '@/app/api/lom/quote/route';
import { POST as postPublicBooking } from '@/app/api/lom/bookings/route';
import { isStudioPreviewMessage } from '@/components/admin/studio/protocol';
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
  getCmsState,
  getStudioWorkspaceData,
  MAX_LOCATION_THEMES,
  readStateFromFirestore,
} from '@/lib/cms-store';
import {
  DEMO_LOCATION_HN_ID,
  DEMO_SPACE_HN_101_ID,
  DEMO_SPACE_HN_102_ID,
  fetchLomCatalog,
} from '@/lib/lom-client';
import { parseSafeMarkdown } from '@/lib/markdown';
import { validateImageBuffer } from '@/lib/media-upload';
import {
  computeContrastRatio,
  isWcagAaPass,
  pickReadableInk,
  resolveEffectiveTheme,
  sanitizeThemeOverrides,
  themeToCssVariables,
} from '@/lib/themes';
import type { CmsState, LomCatalogResponse } from '@/lib/types';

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
