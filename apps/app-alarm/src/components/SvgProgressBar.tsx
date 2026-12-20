const SIXTY_TICKS = Array.from({ length: 60 }, (_, idx) => {
  const isHour = idx % 5 === 0;
  const isCardinal = idx % 15 === 0;
  const deg = idx * 6;
  const r1 = isHour ? 44 : 47.5;
  const r2 = 51;
  return { idx, deg, r1, r2, isHour, isCardinal };
});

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

interface SvgCircleProgressProps {
  readonly percent: number;
  readonly sizeClass?: string;
  readonly strokeColor?: string;
  readonly trackColor?: string;
  readonly showTicks?: boolean;
}

export function SvgCircleProgress({
  percent,
  sizeClass = 'w-14 h-14',
  strokeColor = '#4F46E5',
  trackColor = '#EBE6DD',
  showTicks = false,
}: SvgCircleProgressProps) {
  const radius = showTicks ? 42 : 24;
  const viewBox = showTicks ? '0 0 120 120' : '0 0 60 60';
  const center = showTicks ? 60 : 30;
  const strokeWidth = showTicks ? 5.5 : 5;
  const circumference = 2 * Math.PI * radius;
  const safePct = Math.max(0, Math.min(100, percent));
  const offset = circumference - (safePct / 100) * circumference;

  return (
    <svg viewBox={viewBox} className={`${sizeClass} shrink-0`} aria-hidden="true">
      {showTicks && (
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
          {SIXTY_TICKS.map((tick) => (
            <line
              key={tick.idx}
              x1="60"
              y1={tick.isHour ? 11.5 : 13.5}
              x2="60"
              y2={15.5}
              stroke={tick.isHour ? '#2D2A26' : '#6C655B'}
              strokeWidth={tick.isCardinal ? '1.8' : tick.isHour ? '1.2' : '0.6'}
              opacity={tick.isHour ? 1 : 0.45}
              transform={`rotate(${tick.deg} 60 60)`}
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

interface SvgAnalogClockDialProps {
  readonly nowMs: number;
  readonly sizeClass?: string;
  readonly accentColor?: string;
}

export function SvgAnalogClockDial({
  nowMs,
  sizeClass = 'w-[88px] h-[88px]',
  accentColor = '#4F46E5',
}: SvgAnalogClockDialProps) {
  const d = new Date(nowMs);
  const seconds = d.getSeconds();
  const minutes = d.getMinutes() + seconds / 60;
  const hours = (d.getHours() % 12) + minutes / 60;

  const secondAngle = seconds * 6;
  const minuteAngle = minutes * 6;
  const hourAngle = hours * 30;
  const subDialAngle = (seconds % 60) * 6;

  return (
    <svg viewBox="0 0 120 120" className={`${sizeClass} shrink-0`} aria-hidden="true">
      {/* 외곽 워치메이킹 베젤 */}
      <circle cx="60" cy="60" r="57" fill="#FAF8F5" stroke="#EBE6DD" strokeWidth="1.2" />
      <circle cx="60" cy="60" r="52" fill="#FFFFFF" stroke="#EBE6DD" strokeWidth="0.8" />

      {/* 60정밀 눈금 (12/3/6/9 주눈금 2.0, 시 눈금 1.4, 분 눈금 0.7) */}
      {SIXTY_TICKS.map((tick) => (
        <line
          key={tick.idx}
          x1="60"
          y1={60 - tick.r2}
          x2="60"
          y2={60 - tick.r1}
          stroke={tick.isHour ? '#2D2A26' : '#6C655B'}
          strokeWidth={tick.isCardinal ? '2' : tick.isHour ? '1.4' : '0.7'}
          strokeLinecap="butt"
          opacity={tick.isHour ? 1 : 0.55}
          transform={`rotate(${tick.deg} 60 60)`}
        />
      ))}

      {/* 6시 방향 크로노그래프 서브 다이얼 */}
      <circle cx="60" cy="80" r="10" fill="#FAF8F5" stroke="#EBE6DD" strokeWidth="0.8" />
      <line x1="60" y1="71.5" x2="60" y2="73.5" stroke="#6C655B" strokeWidth="0.8" />
      <line x1="60" y1="86.5" x2="60" y2="88.5" stroke="#6C655B" strokeWidth="0.8" />
      <line x1="51.5" y1="80" x2="53.5" y2="80" stroke="#6C655B" strokeWidth="0.8" />
      <line x1="66.5" y1="80" x2="68.5" y2="80" stroke="#6C655B" strokeWidth="0.8" />
      <line
        x1="60"
        y1="80"
        x2="60"
        y2="72.5"
        stroke={accentColor}
        strokeWidth="1.1"
        strokeLinecap="round"
        transform={`rotate(${subDialAngle} 60 80)`}
      />
      <circle cx="60" cy="80" r="1.2" fill="#2D2A26" />

      {/* 도피네(Dauphine) 시침 */}
      <polygon
        points="58.2,64 58.6,34 60,30 61.4,34 61.8,64"
        fill="#2D2A26"
        transform={`rotate(${hourAngle} 60 60)`}
      />

      {/* 도피네 분침 */}
      <polygon
        points="58.8,66 59.2,20 60,16 60.8,20 61.2,66"
        fill="#2D2A26"
        transform={`rotate(${minuteAngle} 60 60)`}
      />

      {/* 인디고 초침 (카운터웨이트 포함) */}
      <g transform={`rotate(${secondAngle} 60 60)`}>
        <line
          x1="60"
          y1="74"
          x2="60"
          y2="14"
          stroke={accentColor}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <circle cx="60" cy="68" r="2.2" fill={accentColor} />
      </g>

      {/* 중심 피벗 캡 */}
      <circle cx="60" cy="60" r="3" fill="#2D2A26" />
      <circle cx="60" cy="60" r="1.3" fill="#FFFFFF" />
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
        rx="1"
        fill={barColor}
        className={active ? 'animate-eq-1' : 'opacity-40'}
      />
      <rect
        x="7.5"
        y="2"
        width="3.5"
        height="14"
        rx="1"
        fill={barColor}
        className={active ? 'animate-eq-2' : 'opacity-40'}
      />
      <rect
        x="13"
        y="5"
        width="3.5"
        height="11"
        rx="1"
        fill={barColor}
        className={active ? 'animate-eq-3' : 'opacity-40'}
      />
      <rect
        x="18.5"
        y="3"
        width="3.5"
        height="13"
        rx="1"
        fill={barColor}
        className={active ? 'animate-eq-1' : 'opacity-40'}
      />
    </svg>
  );
}
