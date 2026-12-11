import { MESSAGE_NAMESPACES, type AppLocale } from './config';
import type viAdmin from '@/locales/vi/admin.json';
import type viCommon from '@/locales/vi/common.json';
import type viStorefront from '@/locales/vi/storefront.json';

/** Tiếng Việt là bản gốc: kiểu của mọi bản dịch lấy theo file tiếng Việt. */
export type AppMessages = {
  common: typeof viCommon;
  admin: typeof viAdmin;
  storefront: typeof viStorefront;
};

/** Nạp toàn bộ chữ của một ngôn ngữ, gom theo namespace. */
export async function loadMessages(locale: AppLocale): Promise<AppMessages> {
  const entries = await Promise.all(
    MESSAGE_NAMESPACES.map(async (namespace) => {
      const mod = (await import(`../locales/${locale}/${namespace}.json`)) as {
        default: AppMessages[typeof namespace];
      };
      return [namespace, mod.default] as const;
    }),
  );
  return Object.fromEntries(entries) as AppMessages;
}
