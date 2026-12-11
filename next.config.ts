import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Nạp chữ theo ngôn ngữ cho trang quản trị (xem src/i18n/request.ts).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["firebase-admin"],
};

export default withNextIntl(nextConfig);
