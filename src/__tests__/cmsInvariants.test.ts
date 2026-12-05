import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUT as putAdminRoom } from '@/app/api/admin/rooms/[lomSpaceId]/route';
import { POST as postAdminPost } from '@/app/api/admin/posts/route';
import { PUT as putAdminTheme } from '@/app/api/admin/theme/route';
import { POST as postAdminUpload } from '@/app/api/admin/upload/route';
import { GET as getPublicCatalog } from '@/app/api/lom/catalog/route';
import { GET as getPublicCalendar } from '@/app/api/lom/calendar/route';
import { POST as postPublicQuote } from '@/app/api/lom/quote/route';
import { POST as postPublicBooking } from '@/app/api/lom/bookings/route';
import { ADMIN_SESSION_COOKIE, createSessionToken, verifySessionToken } from '@/lib/auth';
import { mergeLomCatalogWithCms } from '@/lib/catalog-merge';
import { readStateFromFirestore } from '@/lib/cms-store';
import {
  DEMO_LOCATION_HN_ID,
  DEMO_SPACE_HN_101_ID,
  DEMO_SPACE_HN_102_ID,
  fetchLomCatalog,
} from '@/lib/lom-client';
import { parseSafeMarkdown } from '@/lib/markdown';
import { validateImageBuffer } from '@/lib/media-upload';
import { resolveEffectiveTheme, sanitizeThemeOverrides, themeToCssVariables } from '@/lib/themes';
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
