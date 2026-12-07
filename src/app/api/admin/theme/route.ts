import { NextResponse } from 'next/server';
import { handleGatewayError, jsonError, requireAdminOr401 } from '@/lib/api-utils';
import { sanitizePageBlocks } from '@/lib/blocks/schema';
import { sanitizeFooterConfig, sanitizeHeaderConfig } from '@/lib/chrome-config';
import {
  discardStudioDraft,
  MAX_LOCATION_THEMES,
  publishStudioConfig,
  saveSiteConfigAndThemes,
  saveStudioDraft,
  type SiteConfigPatch,
  VALID_LOCATION_CODE_RE,
} from '@/lib/cms-store';
import { sanitizeThemeId, sanitizeThemeOverrides } from '@/lib/themes';
import type {
  HomepageSectionConfig,
  HomepageSectionId,
  LocationThemeOverride,
} from '@/lib/types';

const ALLOWED_SECTIONS = new Set<HomepageSectionId>([
  'hero',
  'booking_bar',
  'story',
  'rooms',
  'promotions',
  'articles',
  'contact',
]);

type ThemeUpdateMode = 'draft' | 'publish' | 'brand' | 'update';

function parseThemeRequestBody(body: Record<string, unknown>) {
  const rawSite = (body.siteConfig ?? {}) as Record<string, unknown>;
  const sections: HomepageSectionConfig[] | undefined = Array.isArray(rawSite.sections)
    ? rawSite.sections
        .filter(
          (s): s is Record<string, unknown> =>
            Boolean(s) &&
            typeof s === 'object' &&
            ALLOWED_SECTIONS.has((s as Record<string, unknown>).id as HomepageSectionId),
        )
        .map((s) => ({
          id: s.id as HomepageSectionId,
          enabled: Boolean(s.enabled),
          title: typeof s.title === 'string' ? s.title.trim().slice(0, 140) : undefined,
          subtitle: typeof s.subtitle === 'string' ? s.subtitle.trim().slice(0, 280) : undefined,
        }))
    : undefined;

  const blocks = Array.isArray(rawSite.blocks) ? sanitizePageBlocks(rawSite.blocks) : undefined;

  let locationThemes: Record<string, LocationThemeOverride> | undefined;
  if (body.locationThemes && typeof body.locationThemes === 'object' && !Array.isArray(body.locationThemes)) {
    locationThemes = {};
    let count = 0;
    for (const [rawCode, entry] of Object.entries(body.locationThemes as Record<string, unknown>)) {
      if (count >= MAX_LOCATION_THEMES) break;
      const code = rawCode.trim().toUpperCase();
      if (!VALID_LOCATION_CODE_RE.test(code) || !entry || typeof entry !== 'object') continue;
      const entryObj = entry as Record<string, unknown>;
      const locEntry: LocationThemeOverride = {
        locationCode: code,
        themeId: sanitizeThemeId(entryObj.themeId, 'boutique'),
        custom: sanitizeThemeOverrides(entryObj.custom),
      };
      if (Array.isArray(entryObj.blocks)) {
        locEntry.blocks = sanitizePageBlocks(entryObj.blocks);
      }
      if (
        entryObj.headerConfig &&
        typeof entryObj.headerConfig === 'object' &&
        !Array.isArray(entryObj.headerConfig)
      ) {
        locEntry.headerConfig = sanitizeHeaderConfig(entryObj.headerConfig);
      }
      if (
        entryObj.footerConfig &&
        typeof entryObj.footerConfig === 'object' &&
        !Array.isArray(entryObj.footerConfig)
      ) {
        locEntry.footerConfig = sanitizeFooterConfig(entryObj.footerConfig);
      }
      locationThemes[code] = locEntry;
      count++;
    }
  }

  let headerConfig: SiteConfigPatch['headerConfig'];
  if (rawSite.headerConfig === null) {
    headerConfig = null;
  } else if (
    rawSite.headerConfig &&
    typeof rawSite.headerConfig === 'object' &&
    !Array.isArray(rawSite.headerConfig)
  ) {
    headerConfig = sanitizeHeaderConfig(rawSite.headerConfig);
  }

  let footerConfig: SiteConfigPatch['footerConfig'];
  if (rawSite.footerConfig === null) {
    footerConfig = null;
  } else if (
    rawSite.footerConfig &&
    typeof rawSite.footerConfig === 'object' &&
    !Array.isArray(rawSite.footerConfig)
  ) {
    footerConfig = sanitizeFooterConfig(rawSite.footerConfig);
  }

  const sitePatch: SiteConfigPatch = {
    brandName: typeof rawSite.brandName === 'string' ? rawSite.brandName.trim().slice(0, 100) : undefined,
    tagline: typeof rawSite.tagline === 'string' ? rawSite.tagline.trim().slice(0, 160) : undefined,
    heroBadge: typeof rawSite.heroBadge === 'string' ? rawSite.heroBadge.trim().slice(0, 120) : undefined,
    heroTitle: typeof rawSite.heroTitle === 'string' ? rawSite.heroTitle.trim().slice(0, 180) : undefined,
    heroSubtitle: typeof rawSite.heroSubtitle === 'string' ? rawSite.heroSubtitle.trim().slice(0, 320) : undefined,
    heroImageUrl: typeof rawSite.heroImageUrl === 'string' ? rawSite.heroImageUrl : undefined,
    storyTitle: typeof rawSite.storyTitle === 'string' ? rawSite.storyTitle.trim().slice(0, 160) : undefined,
    storyMarkdown: typeof rawSite.storyMarkdown === 'string' ? rawSite.storyMarkdown.slice(0, 20000) : undefined,
    contactEmail: typeof rawSite.contactEmail === 'string' ? rawSite.contactEmail.trim().slice(0, 120) : undefined,
    contactPhone: typeof rawSite.contactPhone === 'string' ? rawSite.contactPhone.trim().slice(0, 40) : undefined,
    contactAddress: typeof rawSite.contactAddress === 'string' ? rawSite.contactAddress.trim().slice(0, 240) : undefined,
    footerNote: typeof rawSite.footerNote === 'string' ? rawSite.footerNote.trim().slice(0, 240) : undefined,
    themeId: rawSite.themeId !== undefined ? sanitizeThemeId(rawSite.themeId) : undefined,
    customTheme: rawSite.customTheme !== undefined ? sanitizeThemeOverrides(rawSite.customTheme) : undefined,
    sections: sections && sections.length > 0 ? sections : undefined,
    blocks,
    headerConfig,
    footerConfig,
  };

  let mode: ThemeUpdateMode = 'update';
  if (body.mode === 'draft') mode = 'draft';
  else if (body.mode === 'publish') mode = 'publish';
  else if (body.mode === 'brand') mode = 'brand';

  return {
    mode,
    snapshotLabel: typeof body.snapshotLabel === 'string' ? body.snapshotLabel.trim().slice(0, 120) : undefined,
    sitePatch,
    locationThemes,
  };
}

export async function PUT(req: Request) {
  const denied = requireAdminOr401(req);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError('invalid_request', 400, 'Dữ liệu cấu hình giao diện không hợp lệ.');
  }

  try {
    const parsed = parseThemeRequestBody(body);

    if (parsed.mode === 'draft') {
      const draft = await saveStudioDraft({
        siteConfig: parsed.sitePatch,
        locationThemes: parsed.locationThemes,
      });
      return NextResponse.json(
        {
          mode: 'draft',
          draft,
          siteConfig: draft.siteConfig,
          locationThemes: draft.locationThemes,
        },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    if (parsed.mode === 'publish') {
      const { state, snapshot } = await publishStudioConfig({
        siteConfig: parsed.sitePatch,
        locationThemes: parsed.locationThemes,
        snapshotLabel: parsed.snapshotLabel,
      });

      return NextResponse.json(
        {
          mode: 'publish',
          siteConfig: state.siteConfig,
          locationThemes: state.locationThemes,
          snapshot,
          draft: null,
        },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    // Legacy PUT without mode or Tab 4 ('brand'): merge ONLY onto published state and NEVER touch studio_draft
    const state = await saveSiteConfigAndThemes({
      siteConfig: parsed.sitePatch,
      locationThemes: parsed.mode === 'brand' ? undefined : parsed.locationThemes,
    });

    return NextResponse.json(
      {
        mode: parsed.mode,
        siteConfig: state.siteConfig,
        locationThemes: state.locationThemes,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleGatewayError(err);
  }
}

export async function DELETE(req: Request) {
  const denied = requireAdminOr401(req);
  if (denied) return denied;

  try {
    await discardStudioDraft();
    return NextResponse.json(
      { discarded: true, draft: null },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleGatewayError(err);
  }
}
