interface Props {
  score: number
  max?: number
  size?: 'sm' | 'md' | 'lg'
  animate?: boolean
}

const SIZE_MAP = {
  sm: { box: 40, stroke: 3, num: 14, denom: 9 },
  md: { box: 56, stroke: 4, num: 18, denom: 10 },
  lg: { box: 80, stroke: 5, num: 26, denom: 12 },
}

export default function ScoreBadge({ score, max = 8, size = 'md', animate = true }: Props) {
  const cfg = SIZE_MAP[size]
  const pct = Math.max(0, Math.min(score / max, 1))

  const radius = (cfg.box - cfg.stroke) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - pct)

  const color =
    pct >= 0.875 ? 'var(--olive)'
    : pct >= 0.5 ? 'var(--ember)'
    : 'var(--fog)'

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: cfg.box, height: cfg.box }}
    >
      <svg width={cfg.box} height={cfg.box} className="absolute inset-0 -rotate-90">
        {/* Track */}
        <circle
          cx={cfg.box / 2}
          cy={cfg.box / 2}
          r={radius}
          fill="none"
          stroke="var(--rule)"
          strokeWidth={cfg.stroke}
        />
        {/* Progress */}
        <circle
          cx={cfg.box / 2}
          cy={cfg.box / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={cfg.stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={animate ? { transition: 'stroke-dashoffset 0.5s ease-out, stroke 0.3s ease' } : undefined}
        />
      </svg>
      <div className="relative flex flex-col items-center justify-center leading-none">
        <span
          className="font-mono font-medium"
          style={{ color, fontSize: cfg.num, lineHeight: 1 }}
        >
          {score}
        </span>
        <span
          className="font-mono"
          style={{ color: 'var(--fog)', fontSize: cfg.denom, lineHeight: 1.1, marginTop: 1 }}
        >
          /{max}
        </span>
      </div>
    </div>
  )
}
