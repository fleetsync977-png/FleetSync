import React from 'react';

interface FleetSyncLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
  tone?: 'dark' | 'light';
}

const SIZE_MAP = {
  sm: 36,
  md: 44,
  lg: 64,
  xl: 80,
};

export const FleetSyncLogo: React.FC<FleetSyncLogoProps> = ({
  size = 'md',
  showWordmark = false,
  tone = 'dark',
}) => {
  const px = SIZE_MAP[size];
  const bg = tone === 'light' ? '#FFFFFF' : '#14532D';
  const fg = tone === 'light' ? '#14532D' : '#FFFFFF';
  const accent = tone === 'light' ? '#16A34A' : '#4ADE80';

  return (
    <span className="inline-flex items-center gap-3 shrink-0">
      <svg
        width={px}
        height={px}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="FleetSync FS truck logo"
        className="shrink-0"
      >
        <rect width="120" height="120" rx="26" fill={bg} />
        <rect
          x="6"
          y="6"
          width="108"
          height="108"
          rx="20"
          stroke={fg}
          strokeOpacity="0.14"
          strokeWidth="1.5"
        />
        {/* Truck silhouette */}
        <g fill={fg}>
          <rect x="20" y="29" width="49" height="24" rx="4" />
          <path d="M72 36H85.5C87.6 36 89.6 37 90.8 38.7L97.5 47.4C98.3 48.5 98.7 49.8 98.7 51.1V53H72V36Z" />
          <path
            d="M75.8 40H84.8C86 40 87.1 40.6 87.8 41.5L92.2 47.2H75.8V40Z"
            fill={bg}
          />
          <rect x="20" y="51" width="78.7" height="3" rx="1.5" />
          <circle cx="34" cy="56" r="6" fill={bg} />
          <circle cx="34" cy="56" r="3.4" fill={fg} />
          <circle cx="60" cy="56" r="6" fill={bg} />
          <circle cx="60" cy="56" r="3.4" fill={fg} />
          <circle cx="86" cy="56" r="6" fill={bg} />
          <circle cx="86" cy="56" r="3.4" fill={fg} />
        </g>
        {/* Crisp FS monogram */}
        <text
          x="60"
          y="94"
          textAnchor="middle"
          fill={fg}
          fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          fontWeight="800"
          fontSize="35"
          letterSpacing="-1.2"
        >
          FS
        </text>
        <rect x="33" y="100" width="54" height="3" rx="1.5" fill={accent} />
      </svg>
      {showWordmark && (
        <span
          className={`font-bold tracking-tight whitespace-nowrap ${
            tone === 'light' ? 'text-white' : 'text-[#111C16]'
          } ${size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg'}`}
        >
          FleetSync
        </span>
      )}
    </span>
  );
};
