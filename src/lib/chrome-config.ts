import { sanitizeUrl } from './format';
import { sanitizeHexColor } from './themes';
import type {
  FooterColumn,
  FooterLayoutId,
  FooterLinkItem,
  FooterSocialLinks,
  FooterTone,
  HeaderLayoutId,
  HeaderNavItem,
  HeaderSurfaceMode,
  LocationThemeOverride,
  SiteConfig,
  SiteFooterConfig,
  SiteHeaderConfig,
  ThemeTokens,
} from './types';

export type {
  FooterColumn,
  FooterLayoutId,
  FooterLinkItem,
  FooterSocialLinks,
  FooterTone,
  HeaderLayoutId,
  HeaderNavItem,
  HeaderSurfaceMode,
  SiteFooterConfig,
  SiteHeaderConfig,
} from './types';

export const MAX_HEADER_NAV_ITEMS = 10;
export const MAX_FOOTER_COLUMNS = 4;
export const MAX_FOOTER_LINKS_PER_COLUMN = 8;

export interface ChromeLayoutOption<T extends string> {
  id: T;
  label: string;
  description: string;
}

export const HEADER_LAYOUT_OPTIONS: ReadonlyArray<ChromeLayoutOption<HeaderLayoutId>> = [
  {
    id: 'editorial_3col',
    label: 'Editorial 3 cột cân bằng',
    description: 'Logo bên trái, menu ở giữa, nút CTA & quản trị bên phải — chuẩn mực tạp chí boutique.',
  },
  {
    id: 'classic_left',
    label: 'Cổ điển căn trái',
    description: 'Logo và thanh điều hướng xếp liền mạch bên trái, chừa khoảng thoáng cho nút đặt phòng bên phải.',
  },
  {
    id: 'centered_logo',
    label: 'Logo chính giữa',
    description: 'Menu nằm bên trái, thương hiệu nổi bật tại tâm giữa và các tác vụ đặt phòng ở bên phải.',
  },
  {
    id: 'minimal_glass',
    label: 'Kính mờ tối giản (Pill Glass)',
    description: 'Thanh điều hướng bo tròn dạng kính mờ gọn nhẹ, hiện đại và tinh tế trên mọi nền ảnh.',
  },
  {
    id: 'two_tier_announcement',
    label: '2 tầng kèm thanh thông báo',
    description: 'Tầng trên hiển thị thông báo ưu đãi & hotline, tầng dưới là thanh logo + menu điều hướng chính.',
  },
];

export const FOOTER_LAYOUT_OPTIONS: ReadonlyArray<ChromeLayoutOption<FooterLayoutId>> = [
  {
    id: 'editorial_giant',
    label: 'Editorial Wordmark khổ lớn',
    description: 'Bố cục nhiều cột sang trọng kết hợp tên thương hiệu khổ lớn đặc trưng ở chân trang.',
  },
  {
    id: 'multi_column',
    label: 'Nhiều cột tiêu chuẩn (Multi-Column)',
    description: 'Trưng bày rõ ràng cột thương hiệu, tối đa 4 cột liên kết, danh sách cơ sở LOM và mạng xã hội.',
  },
  {
    id: 'cta_split',
    label: 'Banner CTA nổi bật + Cột liên kết',
    description: 'Dải kêu gọi đặt phòng nổi bật phía trên, kết nối trực tiếp xuống hệ thống cột liên kết phía dưới.',
  },
  {
    id: 'minimal_compact',
    label: 'Gọn nhẹ 1 hàng (Minimal Compact)',
    description: 'Tối giản chiều cao, gom gọn thương hiệu, liên kết chính, liên hệ và bản quyền trong 1 khung gọn.',
  },
];

const HEADER_LAYOUT_SET = new Set<HeaderLayoutId>([
  'editorial_3col',
  'classic_left',
  'centered_logo',
  'minimal_glass',
  'two_tier_announcement',
]);

const HEADER_SURFACE_SET = new Set<HeaderSurfaceMode>([
  'auto',
  'overlay',
  'solid',
  'tinted',
  'dark_primary',
]);

const FOOTER_LAYOUT_SET = new Set<FooterLayoutId>([
  'editorial_giant',
  'multi_column',
  'cta_split',
  'minimal_compact',
]);

const FOOTER_TONE_SET = new Set<FooterTone>([
  'surface_alt',
  'surface',
  'paper',
  'accent_dark',
]);

const CTA_STYLE_SET = new Set<'primary' | 'outline' | 'accent'>([
  'primary',
  'outline',
  'accent',
]);

function clampText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen);
}

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function cleanId(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return cleaned || fallback;
}

/**
 * Làm sạch URL cho menu/CTA header & footer:
 * Cho phép `/...`, `#anchor`, `tel:...`, hoặc `http(s)://...`; chặn tuyệt đối `javascript:`, `data:`, `vbscript:`.
 */
export function sanitizeLinkHref(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u001F\s<>"]|\\/.test(trimmed)) {
    // Riêng tel: cho phép khoảng trắng số điện thoại trước khi nén, kiểm tra riêng bên dưới
    if (typeof raw === 'string' && /^tel:/i.test(raw.trim())) {
      const compactTel = raw.trim().replace(/\s+/g, '');
      if (/^tel:[+0-9()-]{3,32}$/i.test(compactTel)) {
        return compactTel;
      }
    }
    return fallback;
  }

  if (/^#[a-zA-Z0-9_-]{1,80}$/.test(trimmed)) {
    return trimmed;
  }

  if (/^tel:[+0-9()-]{3,32}$/i.test(trimmed)) {
    return trimmed;
  }

  return sanitizeUrl(trimmed) || fallback;
}

/**
 * Làm sạch URL mạng xã hội: CHỈ chấp nhận `https://` hoặc `http://` hợp lệ.
 */
export function sanitizeSocialUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u001F\s<>"]|\\/.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function defaultHeaderConfig(
  siteConfig?: Partial<Pick<SiteConfig, 'brandName'>>,
): SiteHeaderConfig {
  const brand = siteConfig?.brandName?.trim() || 'The 18th Place';
  return {
    layout: 'editorial_3col',
    surfaceMode: 'auto',
    sticky: true,
    logoUrl: '',
    logoAlt: brand,
    logoHeightPx: 36,
    showTagline: false,
    announcement: {
      enabled: false,
      badge: 'Ưu đãi',
      text: 'Đặt phòng trực tiếp qua website để hưởng giá chuẩn LOM & xác nhận nhanh.',
      linkLabel: 'Xem phòng',
      linkHref: '/phong',
    },
    navItems: [
      { id: 'nav_home', label: 'Trang chủ', href: '/' },
      { id: 'nav_rooms', label: 'Phòng nghỉ', href: '/phong' },
      { id: 'nav_journal', label: 'Tạp chí', href: '/bai-viet' },
      { id: 'nav_contact', label: 'Liên hệ', href: '#lien-he' },
    ],
    autoIncludeLocations: true,
    cta: {
      enabled: true,
      label: 'Đặt phòng ngay',
      href: '#tim-phong',
      style: 'primary',
    },
    showPhone: false,
    showThemeSwitcher: true,
    showAdminLink: true,
  };
}

export function defaultFooterConfig(
  siteConfig?: Partial<Pick<SiteConfig, 'brandName' | 'tagline' | 'footerNote'>>,
  theme?: Partial<Pick<ThemeTokens, 'footerStyle'>>,
): SiteFooterConfig {
  const layout: FooterLayoutId =
    theme?.footerStyle === 'compact' ? 'minimal_compact' : 'editorial_giant';
  const desc =
    siteConfig?.footerNote?.trim() ||
    siteConfig?.tagline?.trim() ||
    'Hệ thống villa & homestay bản sắc Việt kết nối báo giá trực tiếp từ LOM.';

  return {
    layout,
    tone: 'surface_alt',
    customBg: '',
    logoUrl: '',
    description: desc,
    columns: [
      {
        id: 'col_explore',
        heading: 'Khám phá',
        links: [
          { id: 'lnk_home', label: 'Trang chủ', href: '/' },
          { id: 'lnk_rooms', label: 'Phòng nghỉ', href: '/phong' },
          { id: 'lnk_journal', label: 'Tạp chí điểm đến', href: '/bai-viet' },
        ],
      },
      {
        id: 'col_booking',
        heading: 'Đặt phòng & Hỗ trợ',
        links: [
          { id: 'lnk_search', label: 'Kiểm tra lịch trống', href: '/#tim-phong' },
          { id: 'lnk_contact', label: 'Liên hệ lễ tân', href: '/#lien-he' },
        ],
      },
    ],
    autoIncludeLocationsColumn: true,
    socials: {
      facebook: '',
      instagram: '',
      tiktok: '',
      youtube: '',
      zalo: '',
    },
    showContactBlock: true,
    supportHours: 'Hỗ trợ đặt phòng trực tiếp (8h – 22h hằng ngày)',
    ctaBanner: {
      enabled: true,
      title: 'Sẵn sàng cho kỳ nghỉ tiếp theo?',
      subtitle:
        'Kiểm tra lịch trống theo thời gian thực và đặt phòng chuẩn giá trực tiếp từ hệ thống LOM.',
      buttonLabel: 'Tìm phòng trống ngay',
      buttonHref: '#tim-phong',
    },
    copyrightText: '© {year} {brand}. All rights reserved.',
    showGiantWordmark: true,
    showBackToTop: true,
    showAdminLink: true,
  };
}

export function sanitizeHeaderConfig(
  raw: unknown,
  fallback?: SiteHeaderConfig,
): SiteHeaderConfig {
  const base = fallback ?? defaultHeaderConfig();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const obj = raw as Record<string, unknown>;

  const layout = HEADER_LAYOUT_SET.has(obj.layout as HeaderLayoutId)
    ? (obj.layout as HeaderLayoutId)
    : base.layout;
  const surfaceMode = HEADER_SURFACE_SET.has(obj.surfaceMode as HeaderSurfaceMode)
    ? (obj.surfaceMode as HeaderSurfaceMode)
    : base.surfaceMode;

  const rawAnn =
    obj.announcement && typeof obj.announcement === 'object' && !Array.isArray(obj.announcement)
      ? (obj.announcement as Record<string, unknown>)
      : null;

  const announcement = {
    enabled:
      typeof rawAnn?.enabled === 'boolean' ? rawAnn.enabled : base.announcement.enabled,
    badge: clampText(rawAnn?.badge, 40, base.announcement.badge),
    text: clampText(rawAnn?.text, 200, base.announcement.text),
    linkLabel: clampText(rawAnn?.linkLabel, 40, base.announcement.linkLabel),
    linkHref:
      rawAnn?.linkHref !== undefined
        ? sanitizeLinkHref(rawAnn.linkHref, '')
        : base.announcement.linkHref,
  };

  let navItems: HeaderNavItem[] = base.navItems;
  if (Array.isArray(obj.navItems)) {
    const seenIds = new Set<string>();
    const list: HeaderNavItem[] = [];
    for (const item of obj.navItems) {
      if (list.length >= MAX_HEADER_NAV_ITEMS) break;
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const entry = item as Record<string, unknown>;
      const label = clampText(entry.label, 50);
      const href = sanitizeLinkHref(entry.href, '');
      if (!label || !href) continue;
      let id = cleanId(entry.id, `nav_${list.length + 1}`);
      while (seenIds.has(id)) {
        id = `${id}_${list.length + 1}`;
      }
      seenIds.add(id);
      list.push({
        id,
        label,
        href,
        ...(entry.openInNewTab === true ? { openInNewTab: true } : {}),
      });
    }
    navItems = list;
  }

  const rawCta =
    obj.cta && typeof obj.cta === 'object' && !Array.isArray(obj.cta)
      ? (obj.cta as Record<string, unknown>)
      : null;

  const cta = {
    enabled: typeof rawCta?.enabled === 'boolean' ? rawCta.enabled : base.cta.enabled,
    label: clampText(rawCta?.label, 40, base.cta.label),
    href:
      rawCta?.href !== undefined
        ? sanitizeLinkHref(rawCta.href, '')
        : base.cta.href,
    style: CTA_STYLE_SET.has(rawCta?.style as 'primary' | 'outline' | 'accent')
      ? (rawCta?.style as 'primary' | 'outline' | 'accent')
      : base.cta.style,
  };

  return {
    layout,
    surfaceMode,
    sticky: typeof obj.sticky === 'boolean' ? obj.sticky : base.sticky,
    logoUrl: obj.logoUrl !== undefined ? sanitizeUrl(typeof obj.logoUrl === 'string' ? obj.logoUrl : '') : base.logoUrl,
    logoAlt: clampText(obj.logoAlt, 100, base.logoAlt),
    logoHeightPx: clampInt(obj.logoHeightPx, 24, 64, base.logoHeightPx),
    showTagline: typeof obj.showTagline === 'boolean' ? obj.showTagline : base.showTagline,
    announcement,
    navItems,
    autoIncludeLocations:
      typeof obj.autoIncludeLocations === 'boolean'
        ? obj.autoIncludeLocations
        : base.autoIncludeLocations,
    cta,
    showPhone: typeof obj.showPhone === 'boolean' ? obj.showPhone : base.showPhone,
    showThemeSwitcher:
      typeof obj.showThemeSwitcher === 'boolean'
        ? obj.showThemeSwitcher
        : base.showThemeSwitcher,
    showAdminLink:
      typeof obj.showAdminLink === 'boolean' ? obj.showAdminLink : base.showAdminLink,
  };
}

export function sanitizeFooterConfig(
  raw: unknown,
  fallback?: SiteFooterConfig,
): SiteFooterConfig {
  const base = fallback ?? defaultFooterConfig();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const obj = raw as Record<string, unknown>;

  const layout = FOOTER_LAYOUT_SET.has(obj.layout as FooterLayoutId)
    ? (obj.layout as FooterLayoutId)
    : base.layout;
  const tone = FOOTER_TONE_SET.has(obj.tone as FooterTone)
    ? (obj.tone as FooterTone)
    : base.tone;

  let columns: FooterColumn[] = base.columns;
  if (Array.isArray(obj.columns)) {
    const seenColIds = new Set<string>();
    const nextCols: FooterColumn[] = [];
    for (const rawCol of obj.columns) {
      if (nextCols.length >= MAX_FOOTER_COLUMNS) break;
      if (!rawCol || typeof rawCol !== 'object' || Array.isArray(rawCol)) continue;
      const colObj = rawCol as Record<string, unknown>;
      const heading = clampText(colObj.heading, 60) || `Cột ${nextCols.length + 1}`;
      let colId = cleanId(colObj.id, `col_${nextCols.length + 1}`);
      while (seenColIds.has(colId)) {
        colId = `${colId}_${nextCols.length + 1}`;
      }
      seenColIds.add(colId);

      const links: FooterLinkItem[] = [];
      const seenLinkIds = new Set<string>();
      if (Array.isArray(colObj.links)) {
        for (const rawLink of colObj.links) {
          if (links.length >= MAX_FOOTER_LINKS_PER_COLUMN) break;
          if (!rawLink || typeof rawLink !== 'object' || Array.isArray(rawLink)) continue;
          const linkObj = rawLink as Record<string, unknown>;
          const label = clampText(linkObj.label, 60);
          const href = sanitizeLinkHref(linkObj.href, '');
          if (!label || !href) continue;
          let linkId = cleanId(linkObj.id, `lnk_${links.length + 1}`);
          while (seenLinkIds.has(linkId)) {
            linkId = `${linkId}_${links.length + 1}`;
          }
          seenLinkIds.add(linkId);
          links.push({
            id: linkId,
            label,
            href,
            ...(linkObj.openInNewTab === true ? { openInNewTab: true } : {}),
          });
        }
      }

      nextCols.push({ id: colId, heading, links });
    }
    columns = nextCols;
  }

  const rawSocials =
    obj.socials && typeof obj.socials === 'object' && !Array.isArray(obj.socials)
      ? (obj.socials as Record<string, unknown>)
      : null;

  const socials: FooterSocialLinks = {
    facebook: rawSocials ? sanitizeSocialUrl(rawSocials.facebook) : base.socials.facebook,
    instagram: rawSocials ? sanitizeSocialUrl(rawSocials.instagram) : base.socials.instagram,
    tiktok: rawSocials ? sanitizeSocialUrl(rawSocials.tiktok) : base.socials.tiktok,
    youtube: rawSocials ? sanitizeSocialUrl(rawSocials.youtube) : base.socials.youtube,
    zalo: rawSocials ? sanitizeSocialUrl(rawSocials.zalo) : base.socials.zalo,
  };

  const rawCtaBanner =
    obj.ctaBanner && typeof obj.ctaBanner === 'object' && !Array.isArray(obj.ctaBanner)
      ? (obj.ctaBanner as Record<string, unknown>)
      : null;

  const ctaBanner = {
    enabled:
      typeof rawCtaBanner?.enabled === 'boolean'
        ? rawCtaBanner.enabled
        : base.ctaBanner.enabled,
    title: clampText(rawCtaBanner?.title, 140, base.ctaBanner.title),
    subtitle: clampText(rawCtaBanner?.subtitle, 240, base.ctaBanner.subtitle),
    buttonLabel: clampText(rawCtaBanner?.buttonLabel, 50, base.ctaBanner.buttonLabel),
    buttonHref:
      rawCtaBanner?.buttonHref !== undefined
        ? sanitizeLinkHref(rawCtaBanner.buttonHref, '')
        : base.ctaBanner.buttonHref,
  };

  return {
    layout,
    tone,
    customBg:
      obj.customBg !== undefined ? sanitizeHexColor(obj.customBg, '') : base.customBg,
    logoUrl:
      obj.logoUrl !== undefined
        ? sanitizeUrl(typeof obj.logoUrl === 'string' ? obj.logoUrl : '')
        : base.logoUrl,
    description:
      obj.description !== undefined
        ? clampText(obj.description, 400, '')
        : base.description,
    columns,
    autoIncludeLocationsColumn:
      typeof obj.autoIncludeLocationsColumn === 'boolean'
        ? obj.autoIncludeLocationsColumn
        : base.autoIncludeLocationsColumn,
    socials,
    showContactBlock:
      typeof obj.showContactBlock === 'boolean'
        ? obj.showContactBlock
        : base.showContactBlock,
    supportHours:
      obj.supportHours !== undefined
        ? clampText(obj.supportHours, 120, '')
        : base.supportHours,
    ctaBanner,
    copyrightText:
      obj.copyrightText !== undefined
        ? clampText(obj.copyrightText, 200, base.copyrightText)
        : base.copyrightText,
    showGiantWordmark:
      typeof obj.showGiantWordmark === 'boolean'
        ? obj.showGiantWordmark
        : base.showGiantWordmark,
    showBackToTop:
      typeof obj.showBackToTop === 'boolean' ? obj.showBackToTop : base.showBackToTop,
    showAdminLink:
      typeof obj.showAdminLink === 'boolean' ? obj.showAdminLink : base.showAdminLink,
  };
}

export function resolveEffectiveHeaderConfig(
  siteConfig: Pick<SiteConfig, 'brandName' | 'headerConfig'>,
  locationOverride?: Pick<LocationThemeOverride, 'headerConfig'> | null,
): SiteHeaderConfig {
  const baseDefault = defaultHeaderConfig(siteConfig);
  const globalHeader = siteConfig.headerConfig
    ? sanitizeHeaderConfig(siteConfig.headerConfig, baseDefault)
    : baseDefault;

  if (locationOverride?.headerConfig) {
    return sanitizeHeaderConfig(locationOverride.headerConfig, globalHeader);
  }
  return globalHeader;
}

export function resolveEffectiveFooterConfig(
  siteConfig: Pick<SiteConfig, 'brandName' | 'tagline' | 'footerNote' | 'footerConfig'>,
  theme?: Partial<Pick<ThemeTokens, 'footerStyle'>>,
  locationOverride?: Pick<LocationThemeOverride, 'footerConfig'> | null,
): SiteFooterConfig {
  const baseDefault = defaultFooterConfig(siteConfig, theme);
  const globalFooter = siteConfig.footerConfig
    ? sanitizeFooterConfig(siteConfig.footerConfig, baseDefault)
    : baseDefault;

  if (locationOverride?.footerConfig) {
    return sanitizeFooterConfig(locationOverride.footerConfig, globalFooter);
  }
  return globalFooter;
}

export function formatFooterCopyright(template: string, brandName: string): string {
  const year = String(new Date().getFullYear());
  const raw = template?.trim() || '© {year} {brand}. All rights reserved.';
  return raw.replace(/\{year\}/gi, year).replace(/\{brand\}/gi, brandName || 'The 18th Place');
}

export function resolveChromeHref(
  rawHref: unknown,
  previewThemeId?: string | null,
  activePath = '/',
): {
  href: string;
  isExternal: boolean;
  isHash: boolean;
  isTel: boolean;
} {
  const clean = sanitizeLinkHref(rawHref, '');
  if (!clean) {
    return { href: '', isExternal: false, isHash: false, isTel: false };
  }
  if (/^tel:/i.test(clean)) {
    return { href: clean, isExternal: false, isHash: false, isTel: true };
  }
  if (/^https?:\/\//i.test(clean)) {
    return { href: clean, isExternal: true, isHash: false, isTel: false };
  }
  if (clean.startsWith('#')) {
    const canStayLocal = activePath === '/' || activePath.startsWith('/co-so/');
    if (!canStayLocal) {
      const themePart = previewThemeId ? `?theme=${encodeURIComponent(previewThemeId)}` : '';
      return { href: `/${themePart}${clean}`, isExternal: false, isHash: false, isTel: false };
    }
    return { href: clean, isExternal: false, isHash: true, isTel: false };
  }
  if (previewThemeId && clean.startsWith('/')) {
    const [pathAndQuery, hashPart] = clean.split('#');
    const sep = pathAndQuery.includes('?') ? '&' : '?';
    const hashSuffix = hashPart ? `#${hashPart}` : '';
    return {
      href: `${pathAndQuery}${sep}theme=${encodeURIComponent(previewThemeId)}${hashSuffix}`,
      isExternal: false,
      isHash: false,
      isTel: false,
    };
  }
  return { href: clean, isExternal: false, isHash: false, isTel: false };
}
