/**
 * Đếm số lần gọi trong một khoảng thời gian, giữ trong bộ nhớ máy chủ (không lưu lại).
 * Dùng để chặn gửi dồn dập: đếm lượt xem, thử mật khẩu, xin thư đặt lại mật khẩu.
 */
export function createRateLimiter(windowMs: number, max: number) {
  const recent = new Map<string, { count: number; resetAt: number }>();
  return function overLimit(key: string, now = Date.now()): boolean {
    if (recent.size > 5000) recent.clear();
    const entry = recent.get(key);
    if (!entry || entry.resetAt <= now) {
      recent.set(key, { count: 1, resetAt: now + windowMs });
      return false;
    }
    entry.count += 1;
    return entry.count > max;
  };
}
