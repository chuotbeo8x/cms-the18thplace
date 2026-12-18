import { Clock, ExternalLink, MapPin, Phone } from 'lucide-react';
import { SectionHeading, StudioEmptyNote } from '@/components/SiteSection';
import { blockFrame, buttonClass, linkClass, mutedClass, surfaceClass } from '@/components/site-ui';
import { sanitizeMapEmbedUrl } from '@/lib/blocks/schema';
import { cx } from '@/lib/cx';
import { strProp, type BlockRenderProps } from './types';

const metaItemClass = 'flex items-start gap-2.5 text-sm text-base-900 dark:text-base-100';
const metaLabelClass = cx('text-xs tracking-wide uppercase', mutedClass);
const noteClass = cx('rounded-md bg-base-100 px-3.5 py-3 text-sm dark:bg-base-800', mutedClass);

export function MapEmbedBlock({ block, theme, siteConfig, locationScope, isFirstOfType = true, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const frame = blockFrame(block, theme);
  const title = strProp(props, 'title', 'Vị trí & Hướng dẫn di chuyển');
  const subtitle = strProp(props, 'subtitle');
  const address = strProp(props, 'address', locationScope?.address || siteConfig.contactAddress || '');
  const hours = strProp(props, 'hours');
  const phone = strProp(props, 'phone', locationScope?.contactPhone || siteConfig.contactPhone || '');
  const note = strProp(props, 'note');
  const safeEmbedUrl = sanitizeMapEmbedUrl(props.embedUrl, address);
  const sectionId = isFirstOfType && locationScope ? 'lien-he' : undefined;
  const telHref = `tel:${phone.replace(/\s+/g, '')}`;

  const openMapsUrl = address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
    : '';

  if (!safeEmbedUrl && !address) {
    if (!isStudioPreview) return null;
    return (
      <section id={sectionId} className={frame.section}>
        <div className={frame.container}>
          <StudioEmptyNote>
            Nhập địa chỉ hoặc URL Google Maps Embed hợp lệ ở bảng Thuộc tính để hiển thị bản đồ.
          </StudioEmptyNote>
        </div>
      </section>
    );
  }

  const iframeEl = safeEmbedUrl ? (
    <iframe
      src={safeEmbedUrl}
      title={title || 'Bản đồ vị trí'}
      className="block size-full min-h-85 border-0"
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
    />
  ) : null;

  const mapsButton = (label: string) =>
    openMapsUrl ? (
      <a href={openMapsUrl} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary')}>
        <span>{label}</span>
        <ExternalLink size={14} aria-hidden="true" />
      </a>
    ) : null;

  if (variant === 'full_width') {
    return (
      <section id={sectionId} className={frame.section}>
        <div className={frame.container}>
          <SectionHeading title={title} subtitle={subtitle} action={mapsButton('Mở Google Maps')} />

          <div className={cx(surfaceClass, 'overflow-hidden rounded-2xl')}>
            {iframeEl && <div className="h-100">{iframeEl}</div>}
            <div className="flex flex-wrap gap-x-8 gap-y-4 border-t border-base-200 px-6 py-4 dark:border-base-800">
              {address && (
                <div className={metaItemClass}>
                  <MapPin size={15} aria-hidden="true" />
                  <span>{address}</span>
                </div>
              )}
              {hours && (
                <div className={metaItemClass}>
                  <Clock size={15} aria-hidden="true" />
                  <span>{hours}</span>
                </div>
              )}
              {phone && (
                <a href={telHref} className={cx(metaItemClass, linkClass, 'tabular-nums')}>
                  <Phone size={15} aria-hidden="true" />
                  <span>{phone}</span>
                </a>
              )}
            </div>
          </div>
          {note && <p className={cx(noteClass, 'mt-3')}>{note}</p>}
        </div>
      </section>
    );
  }

  // Mặc định: thông tin bên trái, bản đồ bên phải
  return (
    <section id={sectionId} className={frame.section}>
      <div className={frame.container}>
        <div className={cx(surfaceClass, 'grid gap-6 overflow-hidden rounded-2xl shadow-xs md:grid-cols-[0.95fr_1.25fr]')}>
          <div className="flex flex-col gap-4 p-8">
            <SectionHeading title={title} subtitle={subtitle} className="mb-0" />

            <div className="mt-1 flex flex-col gap-3.5">
              {address && (
                <div className={metaItemClass}>
                  <MapPin size={16} aria-hidden="true" className="mt-0.5 flex-none" />
                  <div>
                    <div className={metaLabelClass}>Địa chỉ</div>
                    <div>{address}</div>
                  </div>
                </div>
              )}
              {hours && (
                <div className={metaItemClass}>
                  <Clock size={16} aria-hidden="true" className="mt-0.5 flex-none" />
                  <div>
                    <div className={metaLabelClass}>Giờ phục vụ</div>
                    <div>{hours}</div>
                  </div>
                </div>
              )}
              {phone && (
                <div className={metaItemClass}>
                  <Phone size={16} aria-hidden="true" className="mt-0.5 flex-none" />
                  <div>
                    <div className={metaLabelClass}>Hotline lễ tân</div>
                    <a href={telHref} className={cx(linkClass, 'font-semibold tabular-nums')}>
                      {phone}
                    </a>
                  </div>
                </div>
              )}
            </div>

            {note && <p className={noteClass}>{note}</p>}

            {openMapsUrl && <div className="mt-auto pt-2">{mapsButton('Chỉ đường trên Google Maps')}</div>}
          </div>

          <div className="min-h-85 bg-base-100 dark:bg-base-800">{iframeEl}</div>
        </div>
      </div>
    </section>
  );
}
