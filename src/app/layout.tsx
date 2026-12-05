import type { Metadata } from "next";
import { Be_Vietnam_Pro, Lora, Playfair_Display } from "next/font/google";
import "./globals.css";

const playfair = Playfair_Display({
  variable: "--font-display",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

const lora = Lora({
  variable: "--font-warm",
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${playfair.variable} ${lora.variable} ${beVietnamPro.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
