import type React from 'react';
import { sanitizeHref } from '@/lib/blocks/schema';
import type {
  BlockType,
  MergedCatalogResult,
  MergedLocation,
  PageBlock,
  SiteConfig,
  ThemeTokens,
} from '@/lib/types';

export interface StudioPreviewControls {
  selectedInstanceId?: string | null;
  onSelectBlock?: (instanceId: string) => void;
  onMoveBlock?: (instanceId: string, delta: -1 | 1) => void;
  onDuplicateBlock?: (instanceId: string) => void;
  onDeleteBlock?: (instanceId: string) => void;
}

export interface BlockRenderProps {
  block: PageBlock;
  catalog: MergedCatalogResult;
  siteConfig: SiteConfig;
  theme: ThemeTokens;
  locationScope?: MergedLocation | null;
  previewThemeId?: string | null;
  isFirstVisible?: boolean;
  isFirstOfType?: boolean;
  prevVisibleBlock?: PageBlock | null;
  overlayHeader?: React.ReactNode;
  isStudioPreview?: boolean;
}

export function strProp(props: Record<string, unknown>, key: string, fallback = ''): string {
  const val = props[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

export function rawStrProp(props: Record<string, unknown>, key: string, fallback = ''): string {
  const val = props[key];
  return typeof val === 'string' ? val : fallback;
}

export function numProp(props: Record<string, unknown>, key: string, fallback: number): number {
  const val = Number(props[key]);
  return Number.isFinite(val) ? val : fallback;
}

export function boolProp(props: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const val = props[key];
  return typeof val === 'boolean' ? val : fallback;
}

export function arrProp<T>(props: Record<string, unknown>, key: string): T[] {
  const val = props[key];
  return Array.isArray(val) ? (val as T[]) : [];
}

export function resolveBlockLink(rawHref: unknown, previewThemeId?: string | null): {
  href: string;
  isExternal: boolean;
  isHash: boolean;
} {
  const clean = sanitizeHref(rawHref, '');
  if (!clean) {
    return { href: '', isExternal: false, isHash: false };
  }
  if (clean.startsWith('#')) {
    return { href: clean, isExternal: false, isHash: true };
  }
  if (/^https?:\/\//i.test(clean)) {
    return { href: clean, isExternal: true, isHash: false };
  }
  if (previewThemeId && clean.startsWith('/')) {
    const sep = clean.includes('?') ? '&' : '?';
    return {
      href: `${clean}${sep}theme=${encodeURIComponent(previewThemeId)}`,
      isExternal: false,
      isHash: false,
    };
  }
  return { href: clean, isExternal: false, isHash: false };
}

export function isHeroFullBleedOverlay(
  blocks: PageBlock[],
  theme: ThemeTokens,
  headerConfig?: { surfaceMode?: 'auto' | 'overlay' | 'solid' | 'tinted' | 'dark_primary' } | null,
): boolean {
  const firstVisible = blocks.find((b) => b.enabled);
  const isFirstHeroFullBleed =
    firstVisible?.type === 'hero' && firstVisible.variant === 'full_bleed';
  if (!isFirstHeroFullBleed) return false;

  const surfaceMode = headerConfig?.surfaceMode ?? 'auto';
  if (surfaceMode === 'solid' || surfaceMode === 'tinted' || surfaceMode === 'dark_primary') {
    return false;
  }
  if (surfaceMode === 'overlay') {
    return true;
  }
  return theme.headerStyle === 'overlay';
}

export type BlockComponentType = React.ComponentType<BlockRenderProps>;
export type BlockComponentMap = Record<BlockType, BlockComponentType>;
