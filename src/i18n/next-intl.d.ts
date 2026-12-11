import type { AppLocale } from './config';
import type { AppMessages } from './messages';

// Cho TypeScript biết danh sách key: gõ sai key trong t('...') là lỗi khi build.
declare module 'next-intl' {
  interface AppConfig {
    Locale: AppLocale;
    Messages: AppMessages;
  }
}
