interface SvgProgressBarProps {
  readonly percent: number;
  readonly trackColor?: string;
  readonly fillColor?: string;
  readonly heightClass?: string;
  readonly label?: string;
}

export function SvgProgressBar({
  percent,
  trackColor = '#EBE6DD',
  fillColor = '#4F46E5',
  heightClass = 'h-2.5',
  label,
}: SvgProgressBarProps) {
  const safePct = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <svg
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
      className={`w-full ${heightClass} rounded-full overflow-hidden block`}
      role="progressbar"
      aria-label={label || '진행률'}
      aria-valuenow={safePct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <rect x="0" y="0" width="100" height="8" rx="4" fill={trackColor} />
      <rect x="0" y="0" width={safePct} height="8" rx="4" fill={fillColor} />
    </svg>
  );
}

interface SvgCircleProgressProps {
  readonly percent: number;
  readonly sizeClass?: string;
  readonly strokeColor?: string;
  readonly trackColor?: string;
}

export function SvgCircleProgress({
  percent,
  sizeClass = 'w-14 h-14',
  strokeColor = '#4F46E5',
  trackColor = '#EBE6DD',
}: SvgCircleProgressProps) {
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const safePct = Math.max(0, Math.min(100, percent));
  const offset = circumference - (safePct / 100) * circumference;

  return (
    <svg viewBox="0 0 60 60" className={`${sizeClass} -rotate-90 shrink-0`} aria-hidden="true">
      <circle
        cx="30"
        cy="30"
        r={radius}
        fill="none"
        stroke={trackColor}
        strokeWidth="5"
      />
      <circle
        cx="30"
        cy="30"
        r={radius}
        fill="none"
        stroke={strokeColor}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
      />
    </svg>
  );
}
