interface BrandLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({ variant = 'light', size = 'md' }: BrandLogoProps) {
  const iconSize = size === 'sm' ? 26 : size === 'lg' ? 36 : 30;
  const textClass =
    size === 'sm'
      ? 'text-base tracking-tight'
      : size === 'lg'
      ? 'text-xl tracking-tight'
      : 'text-lg tracking-tight';

  const primaryColor = variant === 'dark' ? '#FFFFFF' : '#0A1628';
  const shieldStroke = variant === 'dark' ? '#10B981' : '#059669';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Outer Protective Shield */}
        <path
          d="M18 3L5.5 8.2V17.4C5.5 25.1 10.8 31.8 18 33.8C25.2 31.8 30.5 25.1 30.5 17.4V8.2L18 3Z"
          stroke={shieldStroke}
          strokeWidth="2"
          strokeLinejoin="round"
          fill={variant === 'dark' ? 'rgba(16, 185, 129, 0.08)' : 'rgba(5, 150, 105, 0.06)'}
        />
        {/* Neural Network Connections */}
        <path
          d="M12.5 16L18 11.5L23.5 16M12.5 16L18 22.5L23.5 16M18 11.5V22.5"
          stroke={primaryColor}
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.85"
        />
        {/* Neural Nodes */}
        <circle cx="18" cy="11.5" r="2" fill={shieldStroke} />
        <circle cx="12.5" cy="16" r="1.9" fill={primaryColor} />
        <circle cx="23.5" cy="16" r="1.9" fill={primaryColor} />
        <circle cx="18" cy="22.5" r="2" fill={shieldStroke} />
      </svg>
      <span
        className={`font-display font-bold ${textClass}`}
        style={{ color: primaryColor }}
      >
        NEUROSHIELD
      </span>
    </span>
  );
}
