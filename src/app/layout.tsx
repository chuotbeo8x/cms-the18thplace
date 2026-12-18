import type { Metadata } from "next";
import { Be_Vietnam_Pro, Lora } from "next/font/google";
import { getLocale } from "next-intl/server";
import { AnalyticsBeacon } from "@/components/AnalyticsBeacon";
import { QuickContact } from "@/components/QuickContact";
import { defaultCmsState } from "@/lib/cms-store";
import { getCmsStateForRequest } from "@/lib/page-data";
import { buildRootMetadata } from "@/lib/page-metadata";
// Chỉ kiểu dáng của web công khai. Admin và Studio nạp file riêng trong src/app/admin/layout.tsx.
import "@/styles/site.css";

// Giao diện gốc chỉ dùng 2 phông: Be Vietnam Pro cho nội dung và Lora cho tiêu đề có chân.
const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-be-vietnam-pro",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

/** Tiêu đề, mô tả, ảnh chia sẻ chung lấy theo Thông tin chung (xem src/lib/page-metadata.ts). */
export async function generateMetadata(): Promise<Metadata> {
  let site;
  try {
    site = (await getCmsStateForRequest()).siteConfig;
  } catch (err) {
    console.error('[cms] Failed to load site info for metadata:', err);
    site = defaultCmsState().siteConfig;
  }
  return buildRootMetadata(site);
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      className={`${lora.variable} ${beVietnamPro.variable}`}
    >
      <body>
        {children}
        <QuickContact />
        <AnalyticsBeacon />
      </body>
    </html>
  );
}
