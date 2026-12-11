import { useSyncExternalStore } from 'react';

/**
 * Khách đang hỏi về gì: trang phòng báo tên phòng và ngày đã chọn để nút nhắn nhanh
 * soạn sẵn câu hỏi đúng phòng, đúng ngày. Trang khác không báo gì thì nút dùng câu hỏi chung.
 */
export interface QuickContactTopic {
  room: string;
  /** Chỉ có khi khách đã tự chọn ngày (ngày điền sẵn khi mở trang không tính). */
  checkIn?: string;
  checkOut?: string;
}

let current: QuickContactTopic | null = null;
const listeners = new Set<() => void>();

export function setQuickContactTopic(topic: QuickContactTopic | null): void {
  current = topic;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useQuickContactTopic(): QuickContactTopic | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
