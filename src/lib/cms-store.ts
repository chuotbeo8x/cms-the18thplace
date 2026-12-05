import fs from 'node:fs/promises';
import path from 'node:path';
import postgres from 'postgres';
import { sanitizeUrl, slugifyVi } from './format';
import { DEMO_SPACE_DL_201_ID, DEMO_SPACE_HN_101_ID, DEMO_SPACE_HN_102_ID } from './lom-client';
import { DEFAULT_HOMEPAGE_SECTIONS, sanitizeThemeId, sanitizeThemeOverrides } from './themes';
import type {
  CmsPost,
  CmsState,
  LocationThemeOverride,
  RoomEditorialProfile,
  SiteConfig,
} from './types';

function defaultCmsState(): CmsState {
  const now = '2026-12-05T09:00:00.000Z';
  const siteConfig: SiteConfig = {
    brandName: 'The 18th Place',
    tagline: 'Chuỗi Villa & Homestay Bản Sắc Việt',
    heroBadge: 'Đồng bộ phòng & bảng giá trực tiếp từ LOM',
    heroTitle: 'Chạm vào sự bình yên bản địa, đặt phòng chuẩn giá từng đêm',
    heroSubtitle:
      'Toàn bộ hạng phòng, lịch trống theo ngày, bảng giá cuối tuần, đợt Lễ/Khuyến mãi và mã ưu đãi đều đồng bộ theo thời gian thực từ LOM.',
    heroImageUrl: '/images/hero-courtyard.jpg',
    storyTitle: 'Không gian lưu trú được chăm chút như ngôi nhà thứ hai',
    storyMarkdown:
      'Tại **The 18th Place**, mỗi cơ sở là một lát cắt kiến trúc bản địa — từ sân trong nắng ấm giữa lòng phố cổ Hà Nội tới sườn đồi thông lộng gió ở Đà Lạt.\n\n- **Chính sách minh bạch:** Giá ngày thường, cuối tuần, phụ thu thêm khách và ưu đãi hiển thị đầy đủ trước khi gửi yêu cầu.\n- **Đặt nhanh, xác nhận chuẩn:** Mọi đơn đặt từ website tự động giữ trạng thái chờ xác nhận để lễ tân cơ sở rà soát và hỗ trợ tận tình.',
    contactEmail: 'booking@the18thplace.vn',
    contactPhone: '024 3825 1818',
    contactAddress: '18 Hàng Bạc, Hoàn Kiếm, Hà Nội',
    footerNote: 'Hệ thống CMS giới thiệu & đặt phòng trực tiếp kết nối cổng LOM Public Booking.',
    themeId: 'boutique',
    customTheme: {},
    sections: DEFAULT_HOMEPAGE_SECTIONS,
    updatedAt: now,
  };

  const posts: CmsPost[] = [
    {
      id: 'post-indochine-morning',
      slug: 'buoi-sang-cham-trong-khu-vuon-indochine-pho-co',
      title: 'Một buổi sáng chậm giữa sân vườn Indochine giữa lòng phố cổ',
      excerpt: 'Kiến trúc tường đá ong, gỗ tếch và cách chúng tôi giữ khoảng thở xanh mát ngay trung tâm Hà Nội.',
      category: 'Kiến trúc & Câu chuyện',
      coverImageUrl: '/images/hero-courtyard.jpg',
      bodyMarkdown:
        '## Khoảng lặng sau cánh cổng gỗ\n\nChỉ cách nhịp sống sôi động vài bước chân, khoảng sân lát đá tự nhiên cùng hồ cảnh quan giúp nhiệt độ trong khuôn viên luôn dịu mát hơn bên ngoài.\n\n> Đặt phòng trực tiếp trên website giúp bạn chọn đúng ngày nhận – trả phòng và nhận báo giá cuối tuần hoặc ưu đãi dài ngày tự động.\n\n### Trải nghiệm được yêu thích\n\n- Thưởng thức trà sen sáng bên hiên gỗ.\n- Phòng rộng đón ánh nắng tự nhiên với nội thất mây tre đan thủ công.\n- Hỗ trợ nhận phòng linh hoạt khi liên hệ trước cùng lễ tân.',
      status: 'published',
      locationCode: 'HN',
      attachedSpaceIds: [DEMO_SPACE_HN_101_ID, DEMO_SPACE_HN_102_ID],
      seoTitle: 'Sân vườn Indochine phố cổ | The 18th Place',
      seoDescription: 'Khám phá kiến trúc sân vườn Indochine và các hạng phòng mở đặt trực tuyến tại Hà Nội.',
      publishedAt: '2026-12-01T08:00:00.000Z',
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-01T08:00:00.000Z',
    },
    {
      id: 'post-dalat-pine-guide',
      slug: 'kinh-nghiem-nghi-duong-cuoi-tuan-tai-doi-thong-da-lat',
      title: 'Kinh nghiệm nghỉ dưỡng cuối tuần tại căn gác mái đồi thông Đà Lạt',
      excerpt: 'Gợi ý khung giờ săn mây, chọn hạng phòng cho nhóm 3–5 khách và mẹo áp dụng mã ưu đãi khi đặt sớm.',
      category: 'Cẩm nang du lịch',
      coverImageUrl: '/images/room-garden.jpg',
      bodyMarkdown:
        '## Chuẩn bị cho kỳ nghỉ ngắn ngày\n\nCơ sở Đà Lạt áp dụng **giá cuối tuần từ Thứ 6 đến Chủ nhật**. Nếu đi nhóm từ 3 khách trở lên, bạn có thể nhập số lượng khách thực tế ngay tại khung tìm kiếm để xem ngay chi phí chuẩn đã gồm phụ thu.\n\n1. Kiểm tra lịch ngày trống ngay trên trang chi tiết phòng.\n2. Đi từ 2 đêm trở lên để tận dụng mức giá ưu đãi.\n3. Nhập mã ưu đãi ở bước báo giá trước khi gửi yêu cầu đặt phòng.',
      status: 'published',
      locationCode: 'DL',
      attachedSpaceIds: [DEMO_SPACE_DL_201_ID],
      seoTitle: 'Nghỉ dưỡng đồi thông Đà Lạt | The 18th Place',
      seoDescription: 'Gợi ý chọn phòng và mẹo đặt phòng cuối tuần tại Đà Lạt.',
      publishedAt: '2026-12-03T08:00:00.000Z',
      createdAt: '2026-12-03T08:00:00.000Z',
      updatedAt: '2026-12-03T08:00:00.000Z',
    },
  ];

  return {
    siteConfig,
    locationThemes: {},
    roomProfiles: {},
    posts,
  };
}

function getDataFilePath(): string {
  const customPath = process.env.CMS_DATA_FILE?.trim();
  return customPath ? path.resolve(customPath) : path.join(process.cwd(), 'data', 'cms-store.json');
}

function getDbClient() {
  const dbUrl = process.env.CMS_DATABASE_URL?.trim();
  if (!dbUrl) return null;
  return postgres(dbUrl, {
    max: 3,
    idle_timeout: 20,
    connect_timeout: 10,
  });
}

let pgSchemaInitialized = false;
async function ensurePgSchema(sql: postgres.Sql) {
  if (pgSchemaInitialized) return;
  const schemaPath = path.join(process.cwd(), 'supabase', 'cms_schema.sql');
  const ddl = await fs.readFile(schemaPath, 'utf8');
  await sql.unsafe(ddl);
  pgSchemaInitialized = true;
}

function normalizeState(raw: Partial<CmsState> | null | undefined): CmsState {
  const defaults = defaultCmsState();
  const siteConfig: SiteConfig = {
    ...defaults.siteConfig,
    ...(raw?.siteConfig ?? {}),
    themeId: sanitizeThemeId(raw?.siteConfig?.themeId, defaults.siteConfig.themeId),
    customTheme: sanitizeThemeOverrides(raw?.siteConfig?.customTheme),
    sections:
      Array.isArray(raw?.siteConfig?.sections) && raw.siteConfig.sections.length > 0
        ? raw.siteConfig.sections
        : defaults.siteConfig.sections,
  };
  return {
    siteConfig,
    locationThemes: raw?.locationThemes ?? {},
    roomProfiles: raw?.roomProfiles ?? {},
    posts: Array.isArray(raw?.posts) ? raw.posts : defaults.posts,
  };
}

async function readFileStore(): Promise<CmsState> {
  const filePath = getDataFilePath();
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return normalizeState(JSON.parse(raw) as Partial<CmsState>);
  } catch {
    return defaultCmsState();
  }
}

async function writeFileStore(state: CmsState): Promise<void> {
  const filePath = getDataFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(state, null, 2), 'utf8');
  await fs.rename(tempPath, filePath);
}

export async function getCmsState(): Promise<CmsState> {
  const sql = getDbClient();
  if (!sql) {
    return readFileStore();
  }

  try {
    await ensurePgSchema(sql);
    const defaults = defaultCmsState();
    const [siteRow] = await sql`select * from public.cms_site_config where id = 'default' limit 1`;
    const locationRows = await sql`select * from public.cms_location_themes order by location_code asc`;
    const roomRows = await sql`select * from public.cms_room_profiles order by sort_order asc, updated_at desc`;
    const postRows = await sql`select * from public.cms_posts order by coalesce(published_at, created_at) desc`;

    const siteConfig: SiteConfig = siteRow
      ? {
          brandName: String(siteRow.brand_name),
          tagline: String(siteRow.tagline),
          heroBadge: String(siteRow.hero_badge ?? ''),
          heroTitle: String(siteRow.hero_title ?? ''),
          heroSubtitle: String(siteRow.hero_subtitle ?? ''),
          heroImageUrl: sanitizeUrl(String(siteRow.hero_image_url ?? '')) || defaults.siteConfig.heroImageUrl,
          storyTitle: String(siteRow.story_title ?? defaults.siteConfig.storyTitle),
          storyMarkdown: String(siteRow.story_markdown ?? defaults.siteConfig.storyMarkdown),
          contactEmail: String(siteRow.contact_email ?? ''),
          contactPhone: String(siteRow.contact_phone ?? ''),
          contactAddress: String(siteRow.contact_address ?? ''),
          footerNote: String(siteRow.footer_note ?? ''),
          themeId: sanitizeThemeId(siteRow.theme_id, 'boutique'),
          customTheme: sanitizeThemeOverrides(siteRow.custom_theme_json),
          sections:
            Array.isArray(siteRow.sections_json) && siteRow.sections_json.length > 0
              ? siteRow.sections_json
              : defaults.siteConfig.sections,
          updatedAt: new Date(siteRow.updated_at).toISOString(),
        }
      : defaults.siteConfig;

    const locationThemes: Record<string, LocationThemeOverride> = {};
    for (const row of locationRows) {
      const code = String(row.location_code).trim().toUpperCase();
      locationThemes[code] = {
        locationCode: code,
        themeId: sanitizeThemeId(row.theme_id, 'boutique'),
        custom: sanitizeThemeOverrides(row.custom_theme_json),
      };
    }

    const roomProfiles: Record<string, RoomEditorialProfile> = {};
    for (const row of roomRows) {
      const spaceId = String(row.lom_space_id);
      roomProfiles[spaceId] = {
        lomSpaceId: spaceId,
        customTitle: String(row.custom_title ?? ''),
        slug: String(row.slug ?? ''),
        subtitle: String(row.subtitle ?? ''),
        editorialMarkdown: String(row.editorial_markdown ?? ''),
        highlights: Array.isArray(row.highlights) ? row.highlights.map(String) : [],
        galleryUrls: Array.isArray(row.gallery_urls) ? row.gallery_urls.map(String) : [],
        videoUrl: String(row.video_url ?? ''),
        seoTitle: String(row.seo_title ?? ''),
        seoDescription: String(row.seo_description ?? ''),
        featured: Boolean(row.featured),
        sortOrder: Number(row.sort_order ?? 100),
        updatedAt: new Date(row.updated_at).toISOString(),
      };
    }

    const posts: CmsPost[] = postRows.length
      ? postRows.map((row) => ({
          id: String(row.id),
          slug: String(row.slug),
          title: String(row.title),
          excerpt: String(row.excerpt ?? ''),
          category: String(row.category ?? 'Cẩm nang'),
          coverImageUrl: sanitizeUrl(String(row.cover_image_url ?? '')),
          bodyMarkdown: String(row.body_markdown ?? ''),
          status: row.status === 'published' ? 'published' : 'draft',
          locationCode: String(row.location_code ?? ''),
          attachedSpaceIds: Array.isArray(row.attached_space_ids) ? row.attached_space_ids.map(String) : [],
          seoTitle: String(row.seo_title ?? ''),
          seoDescription: String(row.seo_description ?? ''),
          publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
          createdAt: new Date(row.created_at).toISOString(),
          updatedAt: new Date(row.updated_at).toISOString(),
        }))
      : defaults.posts;

    return { siteConfig, locationThemes, roomProfiles, posts };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export async function saveSiteConfigAndThemes(input: {
  siteConfig: Partial<SiteConfig>;
  locationThemes?: Record<string, LocationThemeOverride>;
}): Promise<CmsState> {
  const current = await getCmsState();
  const nextSite: SiteConfig = {
    ...current.siteConfig,
    ...input.siteConfig,
    heroImageUrl:
      input.siteConfig.heroImageUrl !== undefined
        ? sanitizeUrl(input.siteConfig.heroImageUrl) || current.siteConfig.heroImageUrl
        : current.siteConfig.heroImageUrl,
    themeId: sanitizeThemeId(input.siteConfig.themeId, current.siteConfig.themeId),
    customTheme:
      input.siteConfig.customTheme !== undefined
        ? sanitizeThemeOverrides(input.siteConfig.customTheme)
        : current.siteConfig.customTheme,
    sections:
      Array.isArray(input.siteConfig.sections) && input.siteConfig.sections.length > 0
        ? input.siteConfig.sections
        : current.siteConfig.sections,
    updatedAt: new Date().toISOString(),
  };

  const nextLocationThemes: Record<string, LocationThemeOverride> = {};
  const sourceOverrides = input.locationThemes ?? current.locationThemes;
  for (const [rawCode, entry] of Object.entries(sourceOverrides)) {
    const code = rawCode.trim().toUpperCase();
    if (!code || !entry) continue;
    nextLocationThemes[code] = {
      locationCode: code,
      themeId: sanitizeThemeId(entry.themeId, nextSite.themeId),
      custom: sanitizeThemeOverrides(entry.custom),
    };
  }

  const sql = getDbClient();
  if (!sql) {
    const nextState: CmsState = {
      ...current,
      siteConfig: nextSite,
      locationThemes: nextLocationThemes,
    };
    await writeFileStore(nextState);
    return nextState;
  }

  try {
    await ensurePgSchema(sql);
    await sql`
      insert into public.cms_site_config (
        id, brand_name, tagline, story_title, story_markdown, hero_badge, hero_title,
        hero_subtitle, hero_image_url, contact_email, contact_phone, contact_address,
        footer_note, theme_id, custom_theme_json, sections_json, updated_at
      ) values (
        'default', ${nextSite.brandName}, ${nextSite.tagline}, ${nextSite.storyTitle}, ${nextSite.storyMarkdown},
        ${nextSite.heroBadge}, ${nextSite.heroTitle}, ${nextSite.heroSubtitle}, ${nextSite.heroImageUrl},
        ${nextSite.contactEmail}, ${nextSite.contactPhone}, ${nextSite.contactAddress},
        ${nextSite.footerNote}, ${nextSite.themeId}, ${JSON.stringify(nextSite.customTheme)}::jsonb,
        ${JSON.stringify(nextSite.sections)}::jsonb, now()
      )
      on conflict (id) do update set
        brand_name = excluded.brand_name,
        tagline = excluded.tagline,
        story_title = excluded.story_title,
        story_markdown = excluded.story_markdown,
        hero_badge = excluded.hero_badge,
        hero_title = excluded.hero_title,
        hero_subtitle = excluded.hero_subtitle,
        hero_image_url = excluded.hero_image_url,
        contact_email = excluded.contact_email,
        contact_phone = excluded.contact_phone,
        contact_address = excluded.contact_address,
        footer_note = excluded.footer_note,
        theme_id = excluded.theme_id,
        custom_theme_json = excluded.custom_theme_json,
        sections_json = excluded.sections_json,
        updated_at = now()
    `;

    if (input.locationThemes) {
      await sql`delete from public.cms_location_themes`;
      for (const entry of Object.values(nextLocationThemes)) {
        await sql`
          insert into public.cms_location_themes (location_code, theme_id, custom_theme_json, updated_at)
          values (${entry.locationCode}, ${entry.themeId}, ${JSON.stringify(entry.custom ?? {})}::jsonb, now())
        `;
      }
    }

    return getCmsState();
  } finally {
    await sql.end({ timeout: 5 });
  }
}

/**
 * Lưu nội dung mở rộng (ảnh đẹp, bài mô tả, SEO) cho một phòng đã xác minh thuộc LOM.
 * Tuyệt đối không tạo phòng mới độc lập — lomSpaceId bắt buộc phải kiểm tra từ LOM trước khi gọi hàm này.
 */
export async function upsertRoomEditorialProfile(
  lomSpaceId: string,
  patch: Partial<Omit<RoomEditorialProfile, 'lomSpaceId' | 'updatedAt'>>,
): Promise<RoomEditorialProfile> {
  const current = await getCmsState();
  const prev = current.roomProfiles[lomSpaceId];
  const next: RoomEditorialProfile = {
    lomSpaceId,
    customTitle: (patch.customTitle ?? prev?.customTitle ?? '').trim().slice(0, 120),
    slug: slugifyVi((patch.slug ?? prev?.slug ?? '').trim()),
    subtitle: (patch.subtitle ?? prev?.subtitle ?? '').trim().slice(0, 200),
    editorialMarkdown: (patch.editorialMarkdown ?? prev?.editorialMarkdown ?? '').trim().slice(0, 20000),
    highlights: (patch.highlights ?? prev?.highlights ?? [])
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12),
    galleryUrls: (patch.galleryUrls ?? prev?.galleryUrls ?? [])
      .map((u) => sanitizeUrl(u))
      .filter(Boolean)
      .slice(0, 15),
    videoUrl: sanitizeUrl(patch.videoUrl ?? prev?.videoUrl ?? ''),
    seoTitle: (patch.seoTitle ?? prev?.seoTitle ?? '').trim().slice(0, 120),
    seoDescription: (patch.seoDescription ?? prev?.seoDescription ?? '').trim().slice(0, 300),
    featured: patch.featured ?? prev?.featured ?? false,
    sortOrder: Number.isFinite(patch.sortOrder) ? Number(patch.sortOrder) : prev?.sortOrder ?? 100,
    updatedAt: new Date().toISOString(),
  };

  const sql = getDbClient();
  if (!sql) {
    current.roomProfiles[lomSpaceId] = next;
    await writeFileStore(current);
    return next;
  }

  try {
    await ensurePgSchema(sql);
    await sql`
      insert into public.cms_room_profiles (
        lom_space_id, custom_title, slug, subtitle, editorial_markdown,
        highlights, gallery_urls, video_url, seo_title, seo_description,
        featured, sort_order, updated_at
      ) values (
        ${lomSpaceId}::uuid, ${next.customTitle}, ${next.slug}, ${next.subtitle}, ${next.editorialMarkdown},
        ${JSON.stringify(next.highlights)}::jsonb, ${JSON.stringify(next.galleryUrls)}::jsonb,
        ${next.videoUrl}, ${next.seoTitle}, ${next.seoDescription},
        ${next.featured}, ${next.sortOrder}, now()
      )
      on conflict (lom_space_id) do update set
        custom_title = excluded.custom_title,
        slug = excluded.slug,
        subtitle = excluded.subtitle,
        editorial_markdown = excluded.editorial_markdown,
        highlights = excluded.highlights,
        gallery_urls = excluded.gallery_urls,
        video_url = excluded.video_url,
        seo_title = excluded.seo_title,
        seo_description = excluded.seo_description,
        featured = excluded.featured,
        sort_order = excluded.sort_order,
        updated_at = now()
    `;
    return next;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export async function upsertCmsPost(
  input: Partial<CmsPost> & { id?: string; title: string; bodyMarkdown: string },
): Promise<CmsPost> {
  const current = await getCmsState();
  const existing = input.id ? current.posts.find((p) => p.id === input.id) : undefined;
  const now = new Date().toISOString();
  const status: 'draft' | 'published' = input.status === 'published' ? 'published' : 'draft';
  const rawSlug = (input.slug ?? existing?.slug ?? '').trim();
  const baseSlug = slugifyVi(rawSlug || input.title) || `bai-viet-${Date.now()}`;
  const conflictSlug = current.posts.some((p) => p.slug === baseSlug && p.id !== existing?.id);
  const slug = conflictSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  const next: CmsPost = {
    id: existing?.id ?? input.id ?? `post-${Date.now().toString(36)}`,
    slug,
    title: input.title.trim().slice(0, 180),
    excerpt: (input.excerpt ?? existing?.excerpt ?? '').trim().slice(0, 320),
    category: (input.category ?? existing?.category ?? 'Cẩm nang').trim().slice(0, 60) || 'Cẩm nang',
    coverImageUrl: sanitizeUrl(input.coverImageUrl ?? existing?.coverImageUrl ?? ''),
    bodyMarkdown: input.bodyMarkdown.trim().slice(0, 50000),
    status,
    locationCode: (input.locationCode ?? existing?.locationCode ?? '').trim().toUpperCase(),
    attachedSpaceIds: Array.isArray(input.attachedSpaceIds)
      ? Array.from(new Set(input.attachedSpaceIds.filter(Boolean)))
      : existing?.attachedSpaceIds ?? [],
    seoTitle: (input.seoTitle ?? existing?.seoTitle ?? '').trim().slice(0, 120),
    seoDescription: (input.seoDescription ?? existing?.seoDescription ?? '').trim().slice(0, 300),
    publishedAt:
      status === 'published'
        ? existing?.publishedAt ?? now
        : null,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  const sql = getDbClient();
  if (!sql) {
    const others = current.posts.filter((p) => p.id !== next.id);
    current.posts = [next, ...others];
    await writeFileStore(current);
    return next;
  }

  try {
    await ensurePgSchema(sql);
    await sql`
      insert into public.cms_posts (
        id, slug, title, excerpt, category, cover_image_url, body_markdown,
        status, location_code, attached_space_ids, seo_title, seo_description,
        published_at, created_at, updated_at
      ) values (
        ${next.id}, ${next.slug}, ${next.title}, ${next.excerpt}, ${next.category},
        ${next.coverImageUrl}, ${next.bodyMarkdown}, ${next.status}, ${next.locationCode},
        ${next.attachedSpaceIds}::uuid[], ${next.seoTitle}, ${next.seoDescription},
        ${next.publishedAt}, ${next.createdAt}, now()
      )
      on conflict (id) do update set
        slug = excluded.slug,
        title = excluded.title,
        excerpt = excluded.excerpt,
        category = excluded.category,
        cover_image_url = excluded.cover_image_url,
        body_markdown = excluded.body_markdown,
        status = excluded.status,
        location_code = excluded.location_code,
        attached_space_ids = excluded.attached_space_ids,
        seo_title = excluded.seo_title,
        seo_description = excluded.seo_description,
        published_at = excluded.published_at,
        updated_at = now()
    `;
    return next;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export async function deleteCmsPost(id: string): Promise<boolean> {
  const sql = getDbClient();
  if (!sql) {
    const current = await getCmsState();
    const before = current.posts.length;
    current.posts = current.posts.filter((p) => p.id !== id);
    if (current.posts.length === before) return false;
    await writeFileStore(current);
    return true;
  }

  try {
    await ensurePgSchema(sql);
    const deleted = await sql`delete from public.cms_posts where id = ${id} returning id`;
    return deleted.length > 0;
  } finally {
    await sql.end({ timeout: 5 });
  }
}
