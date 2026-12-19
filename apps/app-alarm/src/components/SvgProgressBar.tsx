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
      <rect
        x="0"
        y="0"
        width={safePct}
        height="8"
        rx="4"
        fill={fillColor}
        className="transition-all duration-300 ease-out"
      />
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
        className="transition-all duration-300 ease-out"
      />
    </svg>
  );
}

interface SvgAnalogClockDialProps {
  readonly nowMs: number;
  readonly sizeClass?: string;
  readonly accentColor?: string;
  readonly isDark?: boolean;
}

const DIAL_TICKS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330] as const;

export function SvgAnalogClockDial({
  nowMs,
  sizeClass = 'w-16 h-16',
  accentColor = '#4F46E5',
  isDark = false,
}: SvgAnalogClockDialProps) {
  const d = new Date(nowMs);
  const seconds = d.getSeconds();
  const minutes = d.getMinutes() + seconds / 60;
  const hours = (d.getHours() % 12) + minutes / 60;

  const secondAngle = seconds * 6;
  const minuteAngle = minutes * 6;
  const hourAngle = hours * 30;

  const secRadius = 45;
  const secCircumference = 2 * Math.PI * secRadius;
  const secDashOffset = secCircumference - (seconds / 60) * secCircumference;

  const faceFill = isDark ? '#111318' : '#FFFFFF';
  const faceStroke = isDark ? '#272A33' : '#EBE6DD';
  const trackStroke = isDark ? '#1F2430' : '#EEF2FF';
  const tickCardinal = isDark ? '#F1F5F9' : '#2D2A26';
  const tickMinor = isDark ? '#64748B' : '#C6BEB2';
  const hourStroke = isDark ? '#F8FAFC' : '#2D2A26';
  const minuteStroke = isDark ? '#CBD5E1' : '#4B463F';

  return (
    <svg viewBox="0 0 100 100" className={`${sizeClass} shrink-0`} aria-hidden="true">
      <circle cx="50" cy="50" r="47" fill={faceFill} stroke={faceStroke} strokeWidth="2.5" />
      <circle
        cx="50"
        cy="50"
        r={secRadius}
        fill="none"
        stroke={trackStroke}
        strokeWidth="2.5"
      />
      <circle
        cx="50"
        cy="50"
        r={secRadius}
        fill="none"
        stroke={accentColor}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={secCircumference}
        strokeDashoffset={secDashOffset}
        transform="rotate(-90 50 50)"
      />

      {DIAL_TICKS.map((deg) => {
        const isCardinal = deg % 90 === 0;
        return (
          <line
            key={deg}
            x1="50"
            y1={isCardinal ? 9 : 11}
            x2="50"
            y2={isCardinal ? 15 : 14}
            stroke={isCardinal ? tickCardinal : tickMinor}
            strokeWidth={isCardinal ? '2.2' : '1.4'}
            strokeLinecap="round"
            transform={`rotate(${deg} 50 50)`}
          />
        );
      })}

      {/* 시침 */}
      <line
        x1="50"
        y1="52"
        x2="50"
        y2="27"
        stroke={hourStroke}
        strokeWidth="3.2"
        strokeLinecap="round"
        transform={`rotate(${hourAngle} 50 50)`}
      />

      {/* 분침 */}
      <line
        x1="50"
        y1="53"
        x2="50"
        y2="19"
        stroke={minuteStroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        transform={`rotate(${minuteAngle} 50 50)`}
      />

      {/* 초침 */}
      <line
        x1="50"
        y1="56"
        x2="50"
        y2="16"
        stroke={accentColor}
        strokeWidth="1.4"
        strokeLinecap="round"
        transform={`rotate(${secondAngle} 50 50)`}
      />

      <circle cx="50" cy="50" r="3.4" fill={accentColor} />
      <circle cx="50" cy="50" r="1.4" fill="#FFFFFF" />
    </svg>
  );
}

interface SvgEqualizerWavesProps {
  readonly active: boolean;
  readonly barColor?: string;
}

export function SvgEqualizerWaves({
  active,
  barColor = '#4F46E5',
}: SvgEqualizerWavesProps) {
  return (
    <svg viewBox="0 0 24 18" className="w-5 h-4 shrink-0" aria-hidden="true">
      <rect
        x="2"
        y="4"
        width="3.5"
        height="12"
        rx="1.5"
        fill={barColor}
        className={active ? 'animate-eq-1' : 'opacity-40'}
      />
      <rect
        x="7.5"
        y="2"
        width="3.5"
        height="14"
        rx="1.5"
        fill={barColor}
        className={active ? 'animate-eq-2' : 'opacity-40'}
      />
      <rect
        x="13"
        y="5"
        width="3.5"
        height="11"
        rx="1.5"
        fill={barColor}
        className={active ? 'animate-eq-3' : 'opacity-40'}
      />
      <rect
        x="18.5"
        y="3"
        width="3.5"
        height="13"
        rx="1.5"
        fill={barColor}
        className={active ? 'animate-eq-1' : 'opacity-40'}
      />
    </svg>
  );
}
