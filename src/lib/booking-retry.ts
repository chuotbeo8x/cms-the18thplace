/**
 * Sau khi gửi đơn đặt phòng không thành công, quyết định giữ hay bỏ mã chống trùng đơn
 * (Idempotency-Key) và có làm mới ô xác minh Turnstile hay không.
 *
 * Mã chống trùng phải được giữ khi gửi lại, vì đơn có thể đã lưu ở LOM dù trang báo lỗi
 * (ví dụ LOM trả lời chậm quá 10 giây). Gửi lại cùng mã thì LOM trả về đúng đơn cũ.
 * Mã đã tự đổi khi khách sửa thông tin đơn, nên chỉ cần bỏ mã khi LOM báo mã này đã dùng
 * cho một đơn khác.
 */
export interface BookingRetryPlan {
  /** Bỏ mã chống trùng, lần gửi sau dùng mã mới. */
  newIdempotencyKey: boolean;
  /** Làm mới Turnstile, vì mã xác minh có thể đã dùng ở lần gửi trước. */
  resetTurnstile: boolean;
}

/** `status` là mã HTTP, hoặc 0 khi mất kết nối và không nhận được trả lời. */
export function bookingRetryPlan(status: number, errorCode?: string | null): BookingRetryPlan {
  if (status >= 400 && status < 500) {
    return {
      newIdempotencyKey: errorCode === 'idempotency_conflict',
      resetTurnstile: true,
    };
  }
  // Mất kết nối hoặc lỗi phía máy chủ: giữ nguyên để khách bấm gửi lại.
  return { newIdempotencyKey: false, resetTurnstile: false };
}
