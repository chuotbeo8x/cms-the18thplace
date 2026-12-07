import Link from 'next/link';
import { MapPin, Phone } from 'lucide-react';
import type { FooterStyle, MergedLocation, SiteConfig, ThemeTokens } from '@/lib/types';

interface SiteFooterProps {
  siteConfig: SiteConfig;
  locations: MergedLocation[];
  footerStyle?: FooterStyle;
  theme?: ThemeTokens;
}

export function SiteFooter({ siteConfig, locations, footerStyle, theme }: SiteFooterProps) {
  const effectiveStyle: FooterStyle = footerStyle ?? theme?.footerStyle ?? 'editorial_giant';
  const year = new Date().getFullYear();

  if (effectiveStyle === 'compact') {
    return (
      <footer className="site-footer editorial-footer is-compact">
        <div className="container editorial-footer-compact-inner">
          <div className="editorial-footer-compact-top">
            <div>
              <div className="editorial-footer-wordmark">{siteConfig.brandName}</div>
              {siteConfig.tagline && (
                <div className="editorial-footer-compact-tagline">{siteConfig.tagline}</div>
              )}
            </div>

            <nav className="editorial-footer-compact-nav" aria-label="Liên kết chân trang">
              <Link href="/" className="link-underline">
                Trang chủ
              </Link>
              <Link href="/phong" className="link-underline">
                Phòng nghỉ
              </Link>
              {locations.map((loc) => (
                <Link
                  key={loc.id}
                  href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}`}
                  className="link-underline"
                >
                  {loc.code}
                </Link>
              ))}
              <Link href="/bai-viet" className="link-underline">
                Tạp chí
              </Link>
              <Link href="/admin" className="link-underline" style={{ color: 'var(--theme-primary)', fontWeight: 600 }}>
                Quản trị CMS
              </Link>
            </nav>

            <div className="editorial-footer-compact-contact tabular-nums">
              {siteConfig.contactPhone && (
                <a href={`tel:${siteConfig.contactPhone.replace(/\s+/g, '')}`} className="link-underline">
                  <Phone size={13} aria-hidden="true" style={{ display: 'inline', marginRight: '5px', verticalAlign: '-2px' }} />
                  {siteConfig.contactPhone}
                </a>
              )}
              {siteConfig.contactEmail && <span>{siteConfig.contactEmail}</span>}
            </div>
          </div>

          <hr className="editorial-footer-rule" />

          <div className="editorial-footer-compact-bottom">
            <span>
              &copy; {year} {siteConfig.brandName}. {siteConfig.footerNote}
            </span>
            <a href="#top" className="editorial-btn-back-top">
              Đầu trang ↑
            </a>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="site-footer editorial-footer">
      <div className="container editorial-footer-inner">
        <div className="editorial-footer-columns">
          <div>
            <div className="editorial-footer-wordmark">{siteConfig.brandName}</div>
            <div className="editorial-footer-meta">
              <div>{siteConfig.tagline}</div>
              {siteConfig.footerNote && <div style={{ marginTop: '0.35rem' }}>{siteConfig.footerNote}</div>}
              <div style={{ marginTop: '0.55rem' }}>
                &copy; {year} {siteConfig.brandName}. All rights reserved.
              </div>
            </div>
          </div>

          <div>
            <nav className="editorial-footer-nav-primary" aria-label="Liên kết chính">
              <Link href="/" className="link-underline">
                Trang chủ
              </Link>
              <Link href="/phong" className="link-underline">
                Phòng nghỉ
              </Link>
              <Link href="/bai-viet" className="link-underline">
                Tạp chí
              </Link>
            </nav>

            <nav className="editorial-footer-nav-secondary" aria-label="Cơ sở và quản trị">
              {locations.map((loc) => (
                <Link
                  key={loc.id}
                  href={`/co-so/${encodeURIComponent(loc.code.toLowerCase())}`}
                  className="link-underline"
                >
                  {loc.name} ({loc.code}) — {loc.mergedSpaces.length} phòng
                </Link>
              ))}
              {locations.length === 0 && (
                <span>Chưa có cơ sở mở bán trực tuyến trên LOM.</span>
              )}
              <Link href="/admin" className="link-underline" style={{ color: 'var(--theme-primary)', fontWeight: 500 }}>
                Vào trang quản trị CMS &amp; Custom Theme →
              </Link>
            </nav>
          </div>

          <div>
            <div className="editorial-footer-contact">
              {siteConfig.contactAddress && (
                <div className="editorial-footer-address-row">
                  <MapPin size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div>{siteConfig.contactAddress}</div>
                    {siteConfig.contactEmail && <div>{siteConfig.contactEmail}</div>}
                  </div>
                </div>
              )}
              {!siteConfig.contactAddress && siteConfig.contactEmail && (
                <div>{siteConfig.contactEmail}</div>
              )}
            </div>

            {siteConfig.contactPhone && (
              <div className="editorial-footer-phone tabular-nums">
                <a
                  href={`tel:${siteConfig.contactPhone.replace(/\s+/g, '')}`}
                  className="editorial-footer-phone-num link-underline"
                >
                  <Phone size={13} aria-hidden="true" style={{ display: 'inline', marginRight: '6px', verticalAlign: '-2px' }} />
                  {siteConfig.contactPhone}
                </a>
                <div>Hỗ trợ đặt phòng trực tiếp (8h – 22h hằng ngày)</div>
              </div>
            )}
          </div>
        </div>

        <hr className="editorial-footer-rule" />

        <div className="editorial-footer-bottom reveal-on-scroll">
          <div className="editorial-giant-wordmark-wrap">
            <div className="editorial-giant-wordmark">{siteConfig.brandName}</div>
          </div>
          <a href="#top" className="editorial-btn-back-top">
            Trở về đầu trang
          </a>
        </div>
      </div>
    </footer>
  );
}
