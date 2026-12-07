import type { LocationThemeOverride, SiteConfig } from '@/lib/types';

export type StudioScope = 'home' | string;

export const STUDIO_HEADER_ID = '__studio_header__';
export const STUDIO_FOOTER_ID = '__studio_footer__';

export interface StudioSyncPayload {
  siteConfig: SiteConfig;
  locationThemes: Record<string, LocationThemeOverride>;
  scope: StudioScope;
  selectedInstanceId: string | null;
}

export interface StudioSyncMessage {
  type: 'CMS_STUDIO_SYNC';
  payload: StudioSyncPayload;
}

export type StudioPreviewToParentMessage =
  | { type: 'CMS_STUDIO_PREVIEW_READY' }
  | { type: 'CMS_STUDIO_ACTION'; action: 'select'; instanceId: string }
  | { type: 'CMS_STUDIO_ACTION'; action: 'move'; instanceId: string; delta: -1 | 1 }
  | { type: 'CMS_STUDIO_ACTION'; action: 'duplicate'; instanceId: string }
  | { type: 'CMS_STUDIO_ACTION'; action: 'delete'; instanceId: string };

export function isStudioSyncMessage(data: unknown): data is StudioSyncMessage {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  return (
    obj.type === 'CMS_STUDIO_SYNC' &&
    Boolean(obj.payload) &&
    typeof obj.payload === 'object'
  );
}

export function isStudioPreviewMessage(data: unknown): data is StudioPreviewToParentMessage {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  if (obj.type === 'CMS_STUDIO_PREVIEW_READY') return true;
  if (obj.type === 'CMS_STUDIO_ACTION' && typeof obj.instanceId === 'string') {
    if (obj.action === 'move') {
      return obj.delta === -1 || obj.delta === 1;
    }
    return (
      obj.action === 'select' ||
      obj.action === 'duplicate' ||
      obj.action === 'delete'
    );
  }
  return false;
}
