import { handleGatewayError, jsonError } from './api-utils';
import { ThemeVersionError } from './cms-store';

/** Lỗi của danh sách giao diện: trả mã để trang quản trị dịch thành câu dễ hiểu. */
export function themeVersionErrorResponse(err: unknown) {
  if (err instanceof ThemeVersionError) {
    return jsonError(err.code, err.status, err.code);
  }
  return handleGatewayError(err);
}
