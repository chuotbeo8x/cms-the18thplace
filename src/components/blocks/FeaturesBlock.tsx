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
import type { AllowedFeatureIcon } from '@/lib/blocks/schema';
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

export function FeaturesBlock({ block, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const title = strProp(props, 'title');
  const subtitle = strProp(props, 'subtitle');
  const items = arrProp<FeatureItem>(props, 'items').filter(
    (item) => item && typeof item.title === 'string' && item.title.trim().length > 0,
  );

  if (items.length === 0) {
    if (!isStudioPreview) return null;
    return (
      <section className="section-block">
        <div className="container">
          {title && <h2 className="editorial-section-heading">{title}</h2>}
          <div className="blk-empty-studio-note" style={{ marginTop: '0.75rem' }}>
            Chưa có mục tiện ích nào — thêm mục mới ở bảng Thuộc tính bên phải.
          </div>
        </div>
      </section>
    );
  }

  const layoutClass =
    variant === 'grid_4'
      ? 'blk-features-grid is-cols-4'
      : variant === 'minimal_list'
        ? 'blk-features-list'
        : 'blk-features-grid is-cols-3';

  return (
    <section className="section-block">
      <div className="container">
        {(title || subtitle) && (
          <div className="section-header">
            <div>
              {title && <h2 className="editorial-section-heading">{title}</h2>}
              {subtitle && <p className="section-subtitle">{subtitle}</p>}
            </div>
          </div>
        )}

        <div className={layoutClass}>
          {items.map((item, idx) => {
            const IconComponent =
              FEATURE_ICON_MAP[item.icon as AllowedFeatureIcon] ?? Sparkles;
            return (
              <div
                key={item.id || `feat_${idx}`}
                className={variant === 'minimal_list' ? 'blk-feature-list-item' : 'blk-feature-card'}
              >
                <div className="blk-feature-icon-wrap" aria-hidden="true">
                  <IconComponent size={20} />
                </div>
                <div className="blk-feature-copy">
                  <h3 className="blk-feature-title">{item.title}</h3>
                  {item.description && <p className="blk-feature-desc">{item.description}</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
