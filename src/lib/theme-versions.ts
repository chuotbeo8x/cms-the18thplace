import { blocksToLegacySections, buildDefaultHomeBlocks, sanitizePageBlocks } from './blocks/schema';
import {
  defaultFooterConfig,
  defaultHeaderConfig,
  sanitizeFooterConfig,
  sanitizeHeaderConfig,
} from './chrome-config';
import { DEFAULT_THEME_SETTINGS, sanitizeThemeSettings } from './themes';
import type { SiteConfig, ThemeDesign, ThemePackage, ThemeVersion } from './types';

/**
 * Nhiều giao diện trong một web và gói giao diện.
 * File này không đụng tới nơi lưu, dùng được cả trên máy chủ lẫn trong Studio.
 */

export const MAX_THEME_VERSIONS = 20;
export const MAX_THEME_VERSION_NAME_LENGTH = 60;
export const MAX_THEME_PACKAGE_DESCRIPTION_LENGTH = 240;
/** Gói thường dưới 200 KB; chặn ở 500 KB để tệp lạ không làm treo trang. */
export const MAX_THEME_PACKAGE_BYTES = 500_000;

export const THEME_PACKAGE_KIND = 'the18thplace.theme-package';
export const THEME_PACKAGE_FORMAT_VERSION = 1;
export const THEME_PACKAGE_FILE_EXTENSION = '.theme.json';

/** Mã lỗi khi đọc tệp gói. Mỗi mã có câu giải thích ở admin.errors. */
export type ThemePackageError =
  | 'package_bad_file'
  | 'package_wrong_kind'
  | 'package_newer_format'
  | 'package_too_large';

export type ThemePackageParseResult =
  | { ok: true; package: ThemePackage }
  | { ok: false; error: ThemePackageError };

/** Lấy phần giao diện ra khỏi cấu hình web. */
export function designFromSite(site: SiteConfig): ThemeDesign {
  const blocks =
    Array.isArray(site.blocks) && site.blocks.length > 0
      ? sanitizePageBlocks(site.blocks)
      : buildDefaultHomeBlocks(site);
  const design: ThemeDesign = {
    theme: sanitizeThemeSettings(site.theme),
    blocks,
  };
  if (site.headerConfig) design.headerConfig = site.headerConfig;
  if (site.footerConfig) design.footerConfig = site.footerConfig;
  return design;
}

/** Đặt một giao diện vào cấu hình web, giữ nguyên tên, liên hệ và nội dung khác. */
export function applyDesignToSite(site: SiteConfig, design: ThemeDesign): SiteConfig {
  const blocks = sanitizePageBlocks(design.blocks);
  const next: SiteConfig = {
    ...site,
    theme: sanitizeThemeSettings(design.theme),
    blocks,
    sections: blocksToLegacySections(blocks),
  };
  if (design.headerConfig) next.headerConfig = design.headerConfig;
  else delete next.headerConfig;
  if (design.footerConfig) next.footerConfig = design.footerConfig;
  else delete next.footerConfig;
  return next;
}

/** Lọc từng phần bằng đúng các hàm kiểm tra dùng khi lưu. */
export function sanitizeThemeDesign(raw: unknown, site: Partial<SiteConfig> = {}): ThemeDesign {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const blocks = Array.isArray(obj.blocks) ? sanitizePageBlocks(obj.blocks) : [];
  const design: ThemeDesign = {
    theme: obj.theme !== undefined ? sanitizeThemeSettings(obj.theme) : { ...DEFAULT_THEME_SETTINGS, colors: {} },
    blocks: blocks.length > 0 ? blocks : buildDefaultHomeBlocks(site),
  };
  if (isPlainObject(obj.headerConfig)) {
    design.headerConfig = sanitizeHeaderConfig(obj.headerConfig, defaultHeaderConfig(site));
  }
  if (isPlainObject(obj.footerConfig)) {
    design.footerConfig = sanitizeFooterConfig(obj.footerConfig, defaultFooterConfig(site));
  }
  return design;
}

export function sanitizeVersionName(raw: unknown, fallback: string): string {
  const name = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
  return (name || fallback).slice(0, MAX_THEME_VERSION_NAME_LENGTH);
}

/** Mã giao diện: chữ, số, gạch nối, gạch dưới. */
export function sanitizeVersionId(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) : '';
}

const IMAGE_KEYS = new Set(['imageUrl', 'posterUrl', 'logoUrl']);

function isImageKey(key: string): boolean {
  return IMAGE_KEYS.has(key) || key.endsWith('ImageUrl');
}

/** Mọi đường link ảnh trong giao diện (khối, đầu trang, chân trang), không trùng. */
export function collectDesignImages(design: ThemeDesign): string[] {
  const found = new Set<string>();
  const walk = (value: unknown, key: string) => {
    if (typeof value === 'string') {
      const url = value.trim();
      if (url && isImageKey(key)) found.add(url);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => walk(item, key));
      return;
    }
    if (isPlainObject(value)) {
      for (const [childKey, child] of Object.entries(value)) walk(child, childKey);
    }
  };
  walk(design.blocks, 'blocks');
  walk(design.headerConfig, 'headerConfig');
  walk(design.footerConfig, 'footerConfig');
  return [...found];
}

/** Ảnh lấy từ web khác (link đầy đủ); ảnh dạng /images/... có sẵn ở mọi web. */
export function isExternalImage(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

/** Khối hiện liên hệ: để trống thì web tự lấy liên hệ ở Thông tin chung. */
const CONTACT_PROP_KEYS = ['phone', 'email', 'address'] as const;

function isPrivateContactHref(href: string): boolean {
  return /^(?:tel:|mailto:)/i.test(href.trim());
}

function scrubContactLinks(value: unknown): unknown {
  if (typeof value === 'string') {
    return isPrivateContactHref(value) ? '' : value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => scrubContactLinks(item));
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = scrubContactLinks(v);
    }
    return out;
  }
  return value;
}

/** Bỏ liên hệ của web cũ khỏi các khối, đầu trang và chân trang, để web mới dùng liên hệ của chính nó. */
export function stripContactFromDesign(design: ThemeDesign): ThemeDesign {
  const blocks = design.blocks.map((block) => {
    const scrubbedProps = scrubContactLinks(block.props) as Record<string, unknown>;
    for (const key of CONTACT_PROP_KEYS) {
      if (typeof scrubbedProps[key] === 'string') scrubbedProps[key] = '';
    }
    if (block.type === 'map_embed' && typeof scrubbedProps.embedUrl === 'string') {
      scrubbedProps.embedUrl = '';
    }
    return { ...block, props: scrubbedProps };
  });

  const next: ThemeDesign = { ...design, blocks };
  if (design.headerConfig) {
    next.headerConfig = {
      ...design.headerConfig,
      logoUrl: '',
      announcement: {
        ...design.headerConfig.announcement,
        linkHref: isPrivateContactHref(design.headerConfig.announcement.linkHref)
          ? ''
          : design.headerConfig.announcement.linkHref,
      },
      navItems: design.headerConfig.navItems.filter((item) => !isPrivateContactHref(item.href)),
      cta: {
        ...design.headerConfig.cta,
        href: isPrivateContactHref(design.headerConfig.cta.href) ? '' : design.headerConfig.cta.href,
      },
    };
  }
  if (design.footerConfig) {
    next.footerConfig = {
      ...design.footerConfig,
      logoUrl: '',
      socials: { facebook: '', instagram: '', tiktok: '', youtube: '', zalo: '' },
      columns: design.footerConfig.columns.map((col) => ({
        ...col,
        links: col.links.filter((link) => !isPrivateContactHref(link.href)),
      })),
      ctaBanner: {
        ...design.footerConfig.ctaBanner,
        buttonHref: isPrivateContactHref(design.footerConfig.ctaBanner.buttonHref)
          ? ''
          : design.footerConfig.ctaBanner.buttonHref,
      },
    };
  }
  return next;
}

export function buildThemePackage(
  version: Pick<ThemeVersion, 'name' | 'design'>,
  options: { description?: string; createdAt?: string } = {},
): ThemePackage {
  const design = stripContactFromDesign(version.design);
  return {
    kind: THEME_PACKAGE_KIND,
    formatVersion: THEME_PACKAGE_FORMAT_VERSION,
    name: sanitizeVersionName(version.name, 'Giao diện'),
    description: (options.description ?? '').trim().slice(0, MAX_THEME_PACKAGE_DESCRIPTION_LENGTH),
    createdAt: options.createdAt ?? new Date().toISOString(),
    design,
    images: collectDesignImages(design),
  };
}

/** Đọc tệp gói đã parse. Sai loại, sai phiên bản hay hỏng đều bị từ chối bằng mã lỗi. */
export function parseThemePackage(raw: unknown, site: Partial<SiteConfig> = {}): ThemePackageParseResult {
  if (!isPlainObject(raw)) return { ok: false, error: 'package_bad_file' };
  if (raw.kind !== THEME_PACKAGE_KIND) return { ok: false, error: 'package_wrong_kind' };
  const format = Number(raw.formatVersion);
  if (!Number.isInteger(format) || format < 1) return { ok: false, error: 'package_bad_file' };
  if (format > THEME_PACKAGE_FORMAT_VERSION) return { ok: false, error: 'package_newer_format' };
  if (!isPlainObject(raw.design) || !Array.isArray(raw.design.blocks) || !isPlainObject(raw.design.theme)) {
    return { ok: false, error: 'package_bad_file' };
  }

  const design = sanitizeThemeDesign(raw.design, site);
  const createdAt = typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt))
    ? raw.createdAt.slice(0, 64)
    : new Date().toISOString();
  return {
    ok: true,
    package: buildThemePackage(
      { name: sanitizeVersionName(raw.name, 'Giao diện'), design },
      {
        description: typeof raw.description === 'string' ? raw.description : '',
        createdAt,
      },
    ),
  };
}

/** Đọc nội dung tệp gói (chữ JSON) do người dùng chọn trên máy. */
export function parseThemePackageText(text: string, site: Partial<SiteConfig> = {}): ThemePackageParseResult {
  if (text.length > MAX_THEME_PACKAGE_BYTES) return { ok: false, error: 'package_too_large' };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'package_bad_file' };
  }
  return parseThemePackage(raw, site);
}

/** Tên tệp khi xuất gói: chữ thường không dấu, nối bằng gạch. */
export function themePackageFileName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'giao-dien'}${THEME_PACKAGE_FILE_EXTENSION}`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
