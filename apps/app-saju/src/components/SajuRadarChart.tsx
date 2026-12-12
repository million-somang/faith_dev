export type SajuElementKey = 'wood' | 'fire' | 'earth' | 'metal' | 'water';

interface SajuRadarChartProps {
  elements: {
    wood: number;
    fire: number;
    earth: number;
    metal: number;
    water: number;
  };
  size?: number;
  dominantKey?: SajuElementKey;
  deficientKey?: SajuElementKey;
  yongshinKey?: SajuElementKey;
  selectedElement?: SajuElementKey | null;
  onSelectElement?: (elem: SajuElementKey) => void;
}

export default function SajuRadarChart({
  elements,
  size = 204,
  dominantKey,
  deficientKey,
  yongshinKey,
  selectedElement,
  onSelectElement,
}: SajuRadarChartProps) {
  const center = size / 2;
  const radius = size * 0.32;

  const axes: {
    key: SajuElementKey;
    label: string;
    color: string;
    angle: number;
    val: number;
  }[] = [
    { key: 'wood', label: '木 목', color: '#1E6B52', angle: -90, val: elements.wood },
    { key: 'fire', label: '火 화', color: '#C84B31', angle: -18, val: elements.fire },
    { key: 'earth', label: '土 토', color: '#B5832F', angle: 54, val: elements.earth },
    { key: 'metal', label: '金 금', color: '#5B6B7C', angle: 126, val: elements.metal },
    { key: 'water', label: '水 수', color: '#1D4E89', angle: 198, val: elements.water },
  ];

  const getCoord = (angleDeg: number, distance: number) => {
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: center + distance * Math.cos(rad),
      y: center + distance * Math.sin(rad),
    };
  };

  const maxVal = Math.max(40, ...axes.map((a) => a.val));
  const polygonPoints = axes
    .map((a) => {
      const dist = (a.val / maxVal) * radius * 0.88 + radius * 0.12;
      const coord = getCoord(a.angle, dist);
      return `${coord.x},${coord.y}`;
    })
    .join(' ');

  return (
    <div className="flex flex-col items-center justify-center py-0.5">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="overflow-visible select-none"
        role="img"
        aria-label="오행 5각 레이더 및 상생 순환 차트"
      >
        <defs>
          <radialGradient id="sajuRadarFill" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#C9A24D" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#1D4E89" stopOpacity="0.22" />
          </radialGradient>
        </defs>

        {/* 상생(相生) 원형 궤도 */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#E6E2D8"
          strokeWidth={1}
          strokeDasharray="3 3"
        />

        {/* 3단계 5각형 그리드 */}
        {[0.36, 0.68, 1].map((scale, i) => {
          const guidePoints = axes
            .map((a) => {
              const coord = getCoord(a.angle, radius * scale);
              return `${coord.x},${coord.y}`;
            })
            .join(' ');
          return (
            <polygon
              key={i}
              points={guidePoints}
              fill={i === 2 ? '#FAF8F4' : 'none'}
              fillOpacity={i === 2 ? 0.65 : 0}
              stroke="#E6E2D8"
              strokeWidth={1}
              strokeDasharray={i < 2 ? '2.5 2.5' : 'none'}
            />
          );
        })}

        {/* 중심축 방사선 */}
        {axes.map((a) => {
          const outerCoord = getCoord(a.angle, radius);
          return (
            <line
              key={a.key}
              x1={center}
              y1={center}
              x2={outerCoord.x}
              y2={outerCoord.y}
              stroke="#DDD7CA"
              strokeWidth={1}
            />
          );
        })}

        {/* 실제 오행 분포 폴리곤 */}
        <polygon
          points={polygonPoints}
          fill="url(#sajuRadarFill)"
          stroke="#0E1629"
          strokeWidth={1.8}
          strokeLinejoin="round"
          className="transition-all duration-500 ease-out"
        />

        {/* 꼭짓점 데이터 포인트 & 인터랙티브 레이블 */}
        {axes.map((a) => {
          const dist = (a.val / maxVal) * radius * 0.88 + radius * 0.12;
          const coord = getCoord(a.angle, dist);
          const labelCoord = getCoord(a.angle, radius + 24);
          const isSelected = selectedElement === a.key;
          const isSpecial =
            dominantKey === a.key || yongshinKey === a.key || deficientKey === a.key;
          const tag =
            dominantKey === a.key
              ? '주도'
              : yongshinKey === a.key
              ? '용신'
              : deficientKey === a.key
              ? '보완'
              : '';

          return (
            <g
              key={a.key}
              onClick={() => onSelectElement?.(a.key)}
              className={onSelectElement ? 'cursor-pointer' : undefined}
            >
              {isSelected && (
                <circle
                  cx={coord.x}
                  cy={coord.y}
                  r={7.5}
                  fill={a.color}
                  fillOpacity={0.18}
                />
              )}
              <circle
                cx={coord.x}
                cy={coord.y}
                r={isSelected || isSpecial ? 4.4 : 3.5}
                fill={a.color}
                stroke="#FFFFFF"
                strokeWidth={1.8}
              />
              <text
                x={labelCoord.x}
                y={labelCoord.y - 4}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="10.5"
                fontWeight="800"
                fill={a.color}
              >
                {a.label} {a.val}%
              </text>
              {tag && (
                <text
                  x={labelCoord.x}
                  y={labelCoord.y + 8}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="8.5"
                  fontWeight="800"
                  fill="#0E1629"
                >
                  [{tag}]
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
