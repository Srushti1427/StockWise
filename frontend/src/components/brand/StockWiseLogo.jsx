import fullLogoImg from '../../assets/stockwise-logo.png';
import iconLogoImg from '../../assets/stockwise-icon.png';

const FULL_HEIGHT_CLASS = {
  sm: 'h-7',
  md: 'h-9',
  lg: 'h-11',
};

const ICON_SIZE_CLASS = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-11 w-11',
};

/**
 * Centralized StockWise brand logo component using the finalized cube-and-leaf asset.
 * Supports full logo or icon-only mode, light/dark backgrounds, and custom sizing.
 */
function StockWiseLogo({
  showText = true,
  inverted = false,
  variant,
  size = 'md',
  width,
  height,
  className = '',
}) {
  const isDarkBg = variant ? variant === 'dark' : inverted;
  const src = showText ? fullLogoImg : iconLogoImg;
  const sizeClass = showText
    ? FULL_HEIGHT_CLASS[size] || FULL_HEIGHT_CLASS.md
    : ICON_SIZE_CLASS[size] || ICON_SIZE_CLASS.md;

  const customStyle =
    width || height
      ? {
          ...(width ? { width } : {}),
          ...(height ? { height } : {}),
        }
      : undefined;

  return (
    <span
      className={[
        'inline-flex shrink-0 items-center justify-center',
        isDarkBg
          ? 'rounded-xl bg-[#FFF4DC] px-2.5 py-1.5 shadow-sm'
          : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <img
        src={src}
        alt="StockWise – Less Waste. Better Decisions."
        style={customStyle}
        className={[
          customStyle ? 'object-contain' : `${sizeClass} w-auto object-contain`,
          'select-none',
        ].join(' ')}
      />
    </span>
  );
}

export default StockWiseLogo;
