import {
  Award,
  Bath,
  Car,
  Clock,
  Coffee,
  Heart,
  Key,
  MapPin,
  Mountain,
  Phone,
  Shield,
  Sparkles,
  Sun,
  Trees,
  Utensils,
  Wifi,
  type LucideIcon,
} from 'lucide-react';
import { SectionHeading, StudioEmptyNote } from '@/components/SiteSection';
import { blockFrame, dividerClass, mutedClass, surfaceClass } from '@/components/site-ui';
import type { AllowedFeatureIcon } from '@/lib/blocks/schema';
import { cx } from '@/lib/cx';
import { arrProp, strProp, type BlockRenderProps } from './types';

const FEATURE_ICON_MAP: Record<AllowedFeatureIcon, LucideIcon> = {
  sparkles: Sparkles,
  wifi: Wifi,
  coffee: Coffee,
  trees: Trees,
  shield: Shield,
  clock: Clock,
  'map-pin': MapPin,
  sun: Sun,
  utensils: Utensils,
  car: Car,
  bath: Bath,
  mountain: Mountain,
  heart: Heart,
  award: Award,
  key: Key,
  phone: Phone,
};

interface FeatureItem {
  id: string;
  icon: string;
  title: string;
  description?: string;
}

export function FeaturesBlock({ block, theme, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const frame = blockFrame(block, theme);
  const title = strProp(props, 'title');
  const subtitle = strProp(props, 'subtitle');
  const items = arrProp<FeatureItem>(props, 'items').filter(
    (item) => item && typeof item.title === 'string' && item.title.trim().length > 0,
  );

  if (items.length === 0) {
    if (!isStudioPreview) return null;
    return (
      <section className={frame.section}>
        <div className={frame.container}>
          <SectionHeading title={title} />
          <StudioEmptyNote>Chưa có mục tiện ích nào — thêm mục mới ở bảng Thuộc tính bên phải.</StudioEmptyNote>
        </div>
      </section>
    );
  }

  const isList = variant === 'minimal_list';
  const layoutClass = isList
    ? 'grid gap-x-10 gap-y-4 md:grid-cols-2'
    : variant === 'grid_4'
      ? 'grid gap-5 sm:grid-cols-2 lg:grid-cols-4'
      : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <section className={frame.section}>
      <div className={frame.container}>
        <SectionHeading title={title} subtitle={subtitle} />

        <div className={layoutClass}>
          {items.map((item, idx) => {
            const IconComponent =
              FEATURE_ICON_MAP[item.icon as AllowedFeatureIcon] ?? Sparkles;
            return (
              <div
                key={item.id || `feat_${idx}`}
                className={
                  isList
                    ? cx('flex items-start gap-4 border-b pb-4', dividerClass)
                    : cx(surfaceClass, 'flex flex-col gap-3 rounded-xl p-6')
                }
              >
                <div
                  className="inline-flex size-10 flex-none items-center justify-center rounded-lg bg-base-100 text-brand-800 dark:bg-base-800 dark:text-brand-300"
                  aria-hidden="true"
                >
                  <IconComponent size={20} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-heading text-lg font-medium text-base-900 dark:text-base-50">{item.title}</h3>
                  {item.description && <p className={cx('mt-1.5 text-sm', mutedClass)}>{item.description}</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
