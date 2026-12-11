import type { Metadata } from "next";
import { Be_Vietnam_Pro, Lora } from "next/font/google";
import { getLocale } from "next-intl/server";
// Chỉ kiểu dáng của web công khai. Admin và Studio nạp file riêng trong src/app/admin/layout.tsx.
import "@/styles/site.css";

// Giao diện gốc chỉ dùng 2 phông: Be Vietnam Pro cho nội dung và Lora cho tiêu đề có chân.
const lora = Lora({
  variable: "--font-serif",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "The 18th Place — Hệ thống đặt phòng & trải nghiệm bản địa",
    template: "%s | The 18th Place",
  },
  description:
    "Khám phá hệ thống phòng nghỉ đồng bộ trực tiếp từ LOM với giá theo ngày thực tế, cuối tuần, ưu đãi lễ hội và đặt phòng giữ chỗ nhanh.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      className={`${lora.variable} ${beVietnamPro.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
