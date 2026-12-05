import { NextResponse } from 'next/server';
import { handleGatewayError, jsonError, requireAdminOr401 } from '@/lib/api-utils';
import { saveSiteConfigAndThemes } from '@/lib/cms-store';
import { sanitizeThemeId, sanitizeThemeOverrides } from '@/lib/themes';
import type { HomepageSectionConfig, HomepageSectionId, LocationThemeOverride } from '@/lib/types';

const ALLOWED_SECTIONS = new Set<HomepageSectionId>([
  'hero',
  'booking_bar',
  'story',
  'rooms',
  'promotions',
  'articles',
  'contact',
]);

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
    const rawSite = (body.siteConfig ?? {}) as Record<string, unknown>;
    const sections: HomepageSectionConfig[] | undefined = Array.isArray(rawSite.sections)
      ? rawSite.sections
          .filter(
            (s): s is Record<string, unknown> =>
              Boolean(s) && typeof s === 'object' && ALLOWED_SECTIONS.has((s as Record<string, unknown>).id as HomepageSectionId),
          )
          .map((s) => ({
            id: s.id as HomepageSectionId,
            enabled: Boolean(s.enabled),
            title: typeof s.title === 'string' ? s.title.trim().slice(0, 140) : undefined,
            subtitle: typeof s.subtitle === 'string' ? s.subtitle.trim().slice(0, 280) : undefined,
          }))
      : undefined;

    let locationThemes: Record<string, LocationThemeOverride> | undefined;
    if (body.locationThemes && typeof body.locationThemes === 'object' && !Array.isArray(body.locationThemes)) {
      locationThemes = {};
      for (const [rawCode, entry] of Object.entries(body.locationThemes as Record<string, unknown>)) {
        const code = rawCode.trim().toUpperCase();
        if (!code || !entry || typeof entry !== 'object') continue;
        const entryObj = entry as Record<string, unknown>;
        locationThemes[code] = {
          locationCode: code,
          themeId: sanitizeThemeId(entryObj.themeId, 'boutique'),
          custom: sanitizeThemeOverrides(entryObj.custom),
        };
      }
    }

    const updated = await saveSiteConfigAndThemes({
      siteConfig: {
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
      },
      locationThemes,
    });

    return NextResponse.json(
      { siteConfig: updated.siteConfig, locationThemes: updated.locationThemes },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleGatewayError(err);
  }
}
