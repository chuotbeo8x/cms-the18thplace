import { containerClass, dividerClass } from '@/components/site-ui';
import { cx } from '@/lib/cx';
import { numProp, strProp, type BlockRenderProps } from './types';

export function SpacerDividerBlock({ block, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const label = strProp(props, 'label');
  const heightPx = Math.min(160, Math.max(8, numProp(props, 'heightPx', 32)));

  if (variant === 'space_only') {
    return (
      <div
        className={cx(isStudioPreview && 'grid place-items-center border border-dashed border-base-300 bg-base-100/60 dark:border-base-700 dark:bg-base-900/60')}
        style={{ height: `${heightPx}px` }}
        aria-hidden="true"
      >
        {isStudioPreview && <span className="rounded-full bg-white px-2 py-0.5 text-xs text-base-700 dark:bg-base-900 dark:text-base-200">Khoảng trống {heightPx}px</span>}
      </div>
    );
  }

  if (variant === 'ornament') {
    return (
      <div
        style={{ paddingBlock: `${Math.round(heightPx / 2)}px` }}
        role="separator"
        aria-label={label || undefined}
      >
        <div className={containerClass(block.style?.containerWidth)}>
          <div className="flex items-center gap-4">
            <span className="h-px flex-1 bg-base-200 dark:bg-base-800" aria-hidden="true" />
            <span className="font-heading text-sm tracking-widest text-base-600 uppercase dark:text-base-400">
              {label ? label : '✦'}
            </span>
            <span className="h-px flex-1 bg-base-200 dark:bg-base-800" aria-hidden="true" />
          </div>
        </div>
      </div>
    );
  }

  // Default: hairline
  return (
    <div
      style={{ paddingBlock: `${Math.round(heightPx / 2)}px` }}
    >
      <div className={containerClass(block.style?.containerWidth)}>
        <hr className={cx('border-t', dividerClass)} />
      </div>
    </div>
  );
}
