import { Clock, ExternalLink, MapPin, Phone } from 'lucide-react';
import { sanitizeMapEmbedUrl } from '@/lib/blocks/schema';
import { strProp, type BlockRenderProps } from './types';

export function MapEmbedBlock({
  block,
  siteConfig,
  locationScope,
  isFirstOfType = true,
  isStudioPreview,
}: BlockRenderProps) {
  const { props, variant } = block;
  const title = strProp(props, 'title', 'Vị trí & Hướng dẫn di chuyển');
  const subtitle = strProp(props, 'subtitle');
  const address = strProp(
    props,
    'address',
    locationScope?.address || siteConfig.contactAddress || '',
  );
  const hours = strProp(props, 'hours');
  const phone = strProp(props, 'phone', locationScope?.contactPhone || siteConfig.contactPhone || '');
  const note = strProp(props, 'note');
  const safeEmbedUrl = sanitizeMapEmbedUrl(props.embedUrl, address);
  const sectionId = isFirstOfType && locationScope ? 'lien-he' : undefined;

  const openMapsUrl = address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
    : '';

  if (!safeEmbedUrl && !address) {
    if (!isStudioPreview) return null;
    return (
      <section id={sectionId} className="section-block">
        <div className="container">
          <div className="blk-empty-studio-note">
            Nhập địa chỉ hoặc URL Google Maps Embed hợp lệ ở bảng Thuộc tính để hiển thị bản đồ.
          </div>
        </div>
      </section>
    );
  }

  const iframeEl = safeEmbedUrl ? (
    <iframe
      src={safeEmbedUrl}
      title={title || 'Bản đồ vị trí'}
      className="blk-map-iframe"
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
    />
  ) : null;

  if (variant === 'full_width') {
    return (
      <section id={sectionId} className="section-block">
        <div className="container">
          {(title || subtitle) && (
            <div className="section-header">
              <div>
                {title && <h2 className="editorial-section-heading">{title}</h2>}
                {subtitle && <p className="section-subtitle">{subtitle}</p>}
              </div>
              {openMapsUrl && (
                <a
                  href={openMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                >
                  <span>Mở Google Maps</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          <div className="blk-map-full-wrap">
            {iframeEl && <div className="blk-map-full-frame">{iframeEl}</div>}
            <div className="blk-map-info-strip">
              {address && (
                <div className="blk-map-meta-item">
                  <MapPin size={15} aria-hidden="true" />
                  <span>{address}</span>
                </div>
              )}
              {hours && (
                <div className="blk-map-meta-item">
                  <Clock size={15} aria-hidden="true" />
                  <span>{hours}</span>
                </div>
              )}
              {phone && (
                <a
                  href={`tel:${phone.replace(/\s+/g, '')}`}
                  className="blk-map-meta-item link-underline tabular-nums"
                >
                  <Phone size={15} aria-hidden="true" />
                  <span>{phone}</span>
                </a>
              )}
            </div>
            {note && <p className="blk-map-note" style={{ marginTop: '0.75rem' }}>{note}</p>}
          </div>
        </div>
      </section>
    );
  }

  // Default: split_info
  return (
    <section id={sectionId} className="section-block">
      <div className="container">
        <div className="blk-map-split">
          <div className="blk-map-info-card">
            {title && <h2 className="editorial-section-heading">{title}</h2>}
            {subtitle && <p className="section-subtitle">{subtitle}</p>}

            <div className="blk-map-meta-list">
              {address && (
                <div className="blk-map-meta-item">
                  <MapPin size={16} aria-hidden="true" />
                  <div>
                    <div className="blk-map-meta-label">Địa chỉ</div>
                    <div>{address}</div>
                  </div>
                </div>
              )}
              {hours && (
                <div className="blk-map-meta-item">
                  <Clock size={16} aria-hidden="true" />
                  <div>
                    <div className="blk-map-meta-label">Giờ phục vụ</div>
                    <div>{hours}</div>
                  </div>
                </div>
              )}
              {phone && (
                <div className="blk-map-meta-item">
                  <Phone size={16} aria-hidden="true" />
                  <div>
                    <div className="blk-map-meta-label">Hotline lễ tân</div>
                    <a
                      href={`tel:${phone.replace(/\s+/g, '')}`}
                      className="link-underline tabular-nums"
                      style={{ fontWeight: 600 }}
                    >
                      {phone}
                    </a>
                  </div>
                </div>
              )}
            </div>

            {note && <p className="blk-map-note">{note}</p>}

            {openMapsUrl && (
              <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
                <a
                  href={openMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                >
                  <span>Chỉ đường trên Google Maps</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
            )}
          </div>

          <div className="blk-map-split-frame">{iframeEl}</div>
        </div>
      </div>
    </section>
  );
}
