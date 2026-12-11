import type { BuiltinThemePackage } from '@/lib/types';
import { parseThemePackage } from '@/lib/theme-versions';
import goc from './goc.theme.json';
import nangAm from './nang-am.theme.json';

/**
 * Gói giao diện có sẵn, đi kèm mỗi lần deploy nên web cơ sở nào cũng có.
 * Thêm gói: xuất một giao diện trong Studio, đặt tệp vào thư mục này rồi khai báo bên dưới.
 * Gói được lọc qua đúng hàm kiểm tra dùng khi nhập tệp; gói hỏng bị bỏ qua.
 */
const RAW_PACKAGES: Array<{ id: string; raw: unknown }> = [
  { id: 'goc', raw: goc },
  { id: 'nang-am', raw: nangAm },
];

export const BUILTIN_THEME_PACKAGES: BuiltinThemePackage[] = RAW_PACKAGES.flatMap(({ id, raw }) => {
  const parsed = parseThemePackage(raw);
  return parsed.ok ? [{ id, package: parsed.package }] : [];
});

export function findBuiltinThemePackage(id: string): BuiltinThemePackage | undefined {
  return BUILTIN_THEME_PACKAGES.find((item) => item.id === id);
}
