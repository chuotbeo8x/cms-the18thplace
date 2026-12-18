import { twMerge } from 'tailwind-merge';

/** Ghép tên lớp Tailwind, bỏ giá trị rỗng; lớp truyền sau thắng lớp trước nếu cùng loại (vd. w-auto thắng w-full). */
export function cx(...names: Array<string | false | null | undefined>): string {
  return twMerge(names.filter(Boolean).join(' '));
}
