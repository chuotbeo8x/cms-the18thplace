import { ArrowRight, Mail, MapPin, Phone } from 'lucide-react';
import { SectionHeading, SmartLink } from '@/components/SiteSection';
import {
  blockFrame,
  buttonClass,
  coverImageClass,
  linkClass,
  mutedClass,
  revealClass,
  surfaceClass,
} from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { sanitizeUrl } from '@/lib/format';
import { resolveBlockLink, strProp, type BlockRenderProps } from './types';

const detailLabelClass = cx('text-xs tracking-wide uppercase', mutedClass);

export function ContactBannerBlock({ block, theme, catalog, siteConfig, locationScope, isFirstOfType = true }: BlockRenderProps) {
  const { props, variant } = block;
  const frame = blockFrame(block, theme);

  const title = strProp(props, 'title', `Khám phá & Đặt phòng ${siteConfig.brandName}`);
  const subtitle = strProp(props, 'subtitle');
  const imageUrl =
    sanitizeUrl(strProp(props, 'imageUrl')) ||
    locationScope?.coverImageUrl ||
    catalog.locations[0]?.coverImageUrl ||
    siteConfig.heroImageUrl ||
    '/images/hero-courtyard.jpg';

  const primaryLabel = strProp(props, 'primaryCtaLabel', 'Đặt phòng trực tuyến');
  const primaryLink = resolveBlockLink(props.primaryCtaHref || '/phong');
  const phone = strProp(props, 'phone', locationScope?.contactPhone || siteConfig.contactPhone || '');
  const email = strProp(props, 'email', siteConfig.contactEmail || '');
  const address = strProp(props, 'address', locationScope?.address || siteConfig.contactAddress || '');
  const telHref = `tel:${phone.replace(/\s+/g, '')}`;
  const sectionId = isFirstOfType ? 'lien-he' : undefined;
  const isWarmCard = variant === 'warm_card';

  const primaryCtaEl =
    primaryLabel && primaryLink.href ? (
      <SmartLink link={primaryLink} className={cx(buttonClass(isWarmCard ? 'primary' : 'photo'), 'group')}>
        <span>{primaryLabel}</span>
        <ArrowRight
          size={14}
          aria-hidden="true"
          className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </SmartLink>
    ) : null;

  if (isWarmCard) {
    return (
      <section id={sectionId} className={frame.section}>
        <div className={frame.container}>
          <div className="grid items-center gap-8 rounded-2xl border border-base-200 bg-base-100 p-7 sm:p-12 md:grid-cols-[1.2fr_0.9fr] dark:border-base-800 dark:bg-base-900">
            <div>
              <SectionHeading title={title} subtitle={subtitle} className="mb-0" />
              <div className="mt-5 flex flex-wrap gap-3">
                {primaryCtaEl}
                {phone && (
                  <a href={telHref} className={buttonClass('secondary', 'md', 'tabular-nums')}>
                    <Phone size={15} aria-hidden="true" />
                    <span>Gọi {phone}</span>
                  </a>
                )}
              </div>
            </div>

            <div className={cx(surfaceClass, 'flex flex-col gap-4 rounded-xl p-5 text-sm')}>
              {phone && (
                <div className="flex items-start gap-2.5">
                  <Phone size={16} aria-hidden="true" className="mt-0.5 flex-none" />
                  <div>
                    <div className={detailLabelClass}>Hotline hỗ trợ</div>
                    <a href={telHref} className={cx(linkClass, 'font-semibold tabular-nums')}>
                      {phone}
                    </a>
                  </div>
                </div>
              )}
              {email && (
                <div className="flex items-start gap-2.5">
                  <Mail size={16} aria-hidden="true" className="mt-0.5 flex-none" />
                  <div>
                    <div className={detailLabelClass}>Email đặt phòng</div>
                    <a href={`mailto:${email}`} className={linkClass}>
                      {email}
                    </a>
                  </div>
                </div>
              )}
              {address && (
                <div className="flex items-start gap-2.5">
                  <MapPin size={16} aria-hidden="true" className="mt-0.5 flex-none" />
                  <div>
                    <div className={detailLabelClass}>Địa chỉ</div>
                    <div>{address}</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Mặc định: ảnh nền có lớp phủ tối
  return (
    <section id={sectionId} className={frame.section}>
      <div className={frame.container}>
        <div
          className={cx(
            'relative isolate flex min-h-90 w-full items-center justify-center overflow-hidden rounded-2xl bg-stone-900 px-8 py-12 text-center',
            revealClass,
          )}
          data-reveal
        >
          <img src={imageUrl} alt={title} className={cx('absolute inset-0 -z-10', coverImageClass)} />
          <div className="pointer-events-none absolute inset-0 -z-10 bg-stone-950/50" aria-hidden="true" />
          <div className="flex max-w-2xl flex-col items-center">
            <h2 className="font-heading text-3xl leading-tight tracking-tight text-balance text-stone-50 sm:text-4xl">
              {title}
            </h2>
            {subtitle && <p className="mt-3.5 max-w-prose text-stone-50/90">{subtitle}</p>}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {primaryCtaEl}
              {phone && (
                <a href={telHref} className={buttonClass('photoGhost', 'md', 'tabular-nums')}>
                  Gọi {phone}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
