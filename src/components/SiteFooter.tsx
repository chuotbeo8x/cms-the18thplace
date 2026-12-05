import Link from 'next/link';
import type { MergedLocation, SiteConfig } from '@/lib/types';

interface SiteFooterProps {
  siteConfig: SiteConfig;
  locations: MergedLocation[];
}

export function SiteFooter({ siteConfig, locations }: SiteFooterProps) {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <div className="brand-name">{siteConfig.brandName}</div>
          <p className="card-excerpt" style={{ marginTop: '0.5rem', maxWidth: '44ch' }}>
            {siteConfig.footerNote || siteConfig.tagline}
          </p>
        </div>

        <div>
          <div style={{ fontWeight: 700, marginBottom: '0.6rem', fontSize: '0.92rem' }}>
            Cơ sở đồng bộ từ LOM
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.88rem' }}>
            {locations.map((loc) => (
              <Link key={loc.id} href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}`}>
                {loc.name} ({loc.code}) — {loc.mergedSpaces.length} phòng
              </Link>
            ))}
            {locations.length === 0 && (
              <span className="price-sub">Chưa có cơ sở mở bán trực tuyến trên LOM.</span>
            )}
          </div>
        </div>

        <div>
          <div style={{ fontWeight: 700, marginBottom: '0.6rem', fontSize: '0.92rem' }}>
            Liên hệ & Quản trị
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.88rem', color: 'var(--theme-muted)' }}>
            {siteConfig.contactAddress && <span>{siteConfig.contactAddress}</span>}
            {siteConfig.contactPhone && <span>Điện thoại: {siteConfig.contactPhone}</span>}
            {siteConfig.contactEmail && <span>Email: {siteConfig.contactEmail}</span>}
            <Link href="/admin" style={{ color: 'var(--theme-primary)', fontWeight: 600, marginTop: '0.25rem' }}>
              Vào trang quản trị CMS & Custom Theme →
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
