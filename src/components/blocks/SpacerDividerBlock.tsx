import { numProp, strProp, type BlockRenderProps } from './types';

export function SpacerDividerBlock({ block, isStudioPreview }: BlockRenderProps) {
  const { props, variant } = block;
  const label = strProp(props, 'label');
  const heightPx = Math.min(160, Math.max(8, numProp(props, 'heightPx', 32)));

  if (variant === 'space_only') {
    return (
      <div
        className={`blk-spacer-empty${isStudioPreview ? ' is-studio-hint' : ''}`}
        style={{ height: `${heightPx}px` }}
        aria-hidden="true"
      >
        {isStudioPreview && <span className="blk-spacer-studio-tag">Khoảng trống {heightPx}px</span>}
      </div>
    );
  }

  if (variant === 'ornament') {
    return (
      <div
        className="blk-divider-wrap"
        style={{ paddingBlock: `${Math.round(heightPx / 2)}px` }}
        role="separator"
        aria-label={label || undefined}
      >
        <div className="container">
          <div className="blk-divider-ornament">
            <span className="blk-divider-line" aria-hidden="true" />
            <span className="blk-divider-center">
              {label ? label : '✦'}
            </span>
            <span className="blk-divider-line" aria-hidden="true" />
          </div>
        </div>
      </div>
    );
  }

  // Default: hairline
  return (
    <div
      className="blk-divider-wrap"
      style={{ paddingBlock: `${Math.round(heightPx / 2)}px` }}
      role="separator"
    >
      <div className="container">
        <hr className="blk-divider-hairline" />
      </div>
    </div>
  );
}
