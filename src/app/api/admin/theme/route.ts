import { NextResponse } from 'next/server';
import { handleGatewayError, jsonError, requireAdmin } from '@/lib/api-utils';
import { can, editorRefOf } from '@/lib/admin-roles';
import { recordAudit } from '@/lib/admin-users-store';
import { sanitizePageBlocks } from '@/lib/blocks/schema';
import { sanitizeFooterConfig, sanitizeHeaderConfig } from '@/lib/chrome-config';
import {
  discardStudioDraft,
  publishStudioConfig,
  saveSiteConfig,
  saveStudioDraft,
  type SiteConfigPatch,
} from '@/lib/cms-store';
import { sanitizeQuickContact } from '@/lib/quick-contact';
import { sanitizeSiteSeo } from '@/lib/seo';
import { sanitizeThemeSettings } from '@/lib/themes';
import type { HomepageSectionConfig, HomepageSectionId } from '@/lib/types';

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
    seo: rawSite.seo !== undefined ? sanitizeSiteSeo(rawSite.seo) : undefined,
    quickContact: rawSite.quickContact !== undefined ? sanitizeQuickContact(rawSite.quickContact) : undefined,
    theme: rawSite.theme !== undefined ? sanitizeThemeSettings(rawSite.theme) : undefined,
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
  };
}

export async function PUT(req: Request) {
  const gate = await requireAdmin(req);
  if (gate.denied) return gate.denied;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError('invalid_request', 400, 'Dữ liệu cấu hình giao diện không hợp lệ.');
  }

  try {
    const parsed = parseThemeRequestBody(body);
    // Thông tin chung cần quyền "brand", Studio (nháp, đăng) cần quyền "theme".
    if (!can(gate.principal.role, parsed.mode === 'brand' ? 'brand' : 'theme')) {
      return jsonError('forbidden', 403, 'Tài khoản này chưa có quyền dùng mục này.');
    }
    const actor = editorRefOf(gate.principal);

    if (parsed.mode === 'draft') {
      const draft = await saveStudioDraft({ siteConfig: parsed.sitePatch });
      return NextResponse.json(
        { mode: 'draft', draft, siteConfig: draft.siteConfig },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    if (parsed.mode === 'publish') {
      const { state, snapshot } = await publishStudioConfig({
        siteConfig: parsed.sitePatch,
        snapshotLabel: parsed.snapshotLabel,
      });
      await recordAudit(actor, 'theme.publish', snapshot.versionName || snapshot.label);

      return NextResponse.json(
        {
          mode: 'publish',
          siteConfig: state.siteConfig,
          snapshot,
          draft: null,
        },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    // Legacy PUT without mode or Tab 4 ('brand'): merge ONLY onto published state and NEVER touch studio_draft
    const state = await saveSiteConfig({ siteConfig: parsed.sitePatch });
    await recordAudit(actor, 'site.update', state.siteConfig.brandName);

    return NextResponse.json(
      { mode: parsed.mode, siteConfig: state.siteConfig },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return handleGatewayError(err);
  }
}

export async function DELETE(req: Request) {
  const gate = await requireAdmin(req, 'theme');
  if (gate.denied) return gate.denied;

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
