import { getRequestConfig } from 'next-intl/server';
import { APP_TIME_ZONE, DEFAULT_LOCALE } from './config';
import { loadMessages } from './messages';

/**
 * next-intl gọi hàm này cho mỗi lượt hiển thị phía máy chủ.
 * Chưa có chỗ đổi ngôn ngữ nên luôn dùng tiếng Việt; khi thêm mục chọn ngôn ngữ
 * thì đọc lựa chọn ở đây, các chỗ dùng t('...') không phải sửa.
 */
export default getRequestConfig(async () => {
  const locale = DEFAULT_LOCALE;
  return {
    locale,
    timeZone: APP_TIME_ZONE,
    messages: await loadMessages(locale),
  };
});
