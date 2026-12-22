interface SvgProgressBarProps {
  readonly percent: number;
  readonly trackColor?: string;
  readonly fillColor?: string;
  readonly heightClass?: string;
  readonly label?: string;
}

export function SvgProgressBar({
  percent,
  trackColor = '#FAF8F5',
  fillColor = '#4F46E5',
  heightClass = 'h-2',
  label,
}: SvgProgressBarProps) {
  const safePct = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <svg
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
      className={`w-full ${heightClass} rounded-sm overflow-hidden block`}
      role="progressbar"
      aria-label={label || '진행률'}
      aria-valuenow={safePct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <rect
        x="0.5"
        y="0.5"
        width="99"
        height="7"
        rx="1.5"
        fill={trackColor}
        stroke="#EBE6DD"
        strokeWidth="1"
      />
      <rect
        x="1"
        y="1"
        width={Math.max(0, (safePct / 100) * 98)}
        height="6"
        rx="1"
        fill={fillColor}
        className="transition-all duration-300 ease-out"
      />
    </svg>
  );
}

interface SvgRingProgressProps {
  readonly percent: number;
  readonly sizeClass?: string;
  readonly strokeColor?: string;
  readonly trackColor?: string;
  readonly showEmblemTicks?: boolean;
}

const TWELVE_MARKERS = Array.from({ length: 12 }, (_, idx) => idx * 30);

export function SvgRingProgress({
  percent,
  sizeClass = 'w-20 h-20',
  strokeColor = '#4F46E5',
  trackColor = '#EBE6DD',
  showEmblemTicks = false,
}: SvgRingProgressProps) {
  const radius = showEmblemTicks ? 42 : 24;
  const viewBox = showEmblemTicks ? '0 0 120 120' : '0 0 60 60';
  const center = showEmblemTicks ? 60 : 30;
  const strokeWidth = showEmblemTicks ? 5.5 : 5;
  const circumference = 2 * Math.PI * radius;
  const safePct = Math.max(0, Math.min(100, percent));
  const offset = circumference - (safePct / 100) * circumference;

  return (
    <svg viewBox={viewBox} className={`${sizeClass} shrink-0`} aria-hidden="true">
      {showEmblemTicks && (
        <>
          <circle
            cx="60"
            cy="60"
            r="57"
            fill="#FAF8F5"
            stroke="#EBE6DD"
            strokeWidth="1.2"
          />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="#FFFFFF"
            stroke="#EBE6DD"
            strokeWidth="0.8"
          />
          {TWELVE_MARKERS.map((deg) => (
            <line
              key={deg}
              x1="60"
              y1="11.5"
              x2="60"
              y2="15"
              stroke="#6C655B"
              strokeWidth="1.2"
              opacity="0.55"
              transform={`rotate(${deg} 60 60)`}
            />
          ))}
        </>
      )}

      <g transform={`rotate(-90 ${center} ${center})`}>
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-300 ease-out"
        />
      </g>
    </svg>
  );
}
