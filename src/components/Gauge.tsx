import { DESIGN_TARGETS } from '../data/facts';
import type { PointSource } from '../data/points';
import type { PointStatus } from '../sim/store';
import { StatusBadge } from './StatusBadge';

interface GaugeProps {
  name: string;
  fillPct: number;
  status: PointStatus;
  source: PointSource;
  selected?: boolean;
  onSelect?: () => void;
}

const STATUS_COLOR: Record<PointStatus, string> = {
  ok: 'var(--ok)',
  warn: 'var(--warn)',
  crit: 'var(--crit)',
  offline: 'var(--offline)',
};

const SOURCE_LABEL: Record<PointSource, string> = {
  sensor: 'Sensor',
  manual: 'Manual',
  estimate: 'Estimasi',
};

const RADIUS = 44;
const CX = 56;
const CY = 56;
const START_ANGLE = 135;
const SWEEP_ANGLE = 270;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function Gauge({ name, fillPct, status, source, selected = false, onSelect }: GaugeProps) {
  const clamped = Math.max(0, Math.min(100, fillPct));
  const arcPath = describeArc(CX, CY, RADIUS, START_ANGLE, START_ANGLE + SWEEP_ANGLE);
  const totalLen = (SWEEP_ANGLE / 360) * 2 * Math.PI * RADIUS;
  const filledLen = (clamped / 100) * totalLen;

  const thresholdAngle = START_ANGLE + (DESIGN_TARGETS.earlyWarningPct / 100) * SWEEP_ANGLE;
  const tickInner = polarToCartesian(CX, CY, RADIUS - 7, thresholdAngle);
  const tickOuter = polarToCartesian(CX, CY, RADIUS + 7, thresholdAngle);

  const strokeColor = STATUS_COLOR[status];

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex flex-col justify-between gap-2 rounded-xl border bg-[var(--surface)] p-3.5 text-left transition-colors ${
        selected ? 'border-[var(--accent)]' : 'border-[var(--border)] hover:border-[var(--accent)]'
      }`}
    >
      <div className="flex w-full items-start justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-[var(--text)]">{name}</div>
          <div className="text-xs text-[var(--text-muted)]">Sumber: {SOURCE_LABEL[source]}</div>
        </div>
        <StatusBadge status={status} />
      </div>

      <div className="flex w-full items-center justify-center">
        <svg viewBox="0 0 112 96" className="h-24 w-28 shrink-0" aria-hidden="true">
          <path
            d={arcPath}
            fill="none"
            stroke="var(--surface-2)"
            strokeWidth={9}
            strokeLinecap="round"
          />
          <path
            d={arcPath}
            fill="none"
            stroke={strokeColor}
            strokeWidth={9}
            strokeLinecap="round"
            strokeDasharray={`${filledLen.toFixed(2)} ${totalLen.toFixed(2)}`}
            style={{ transition: 'stroke-dasharray 350ms ease-out, stroke 300ms ease-out' }}
          />
          {/* 85% early-warning threshold tick */}
          <line
            x1={tickInner.x.toFixed(2)}
            y1={tickInner.y.toFixed(2)}
            x2={tickOuter.x.toFixed(2)}
            y2={tickOuter.y.toFixed(2)}
            stroke="var(--crit)"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <text
            x={CX}
            y={CY + 4}
            textAnchor="middle"
            className="tabular-nums fill-[var(--text)] text-[20px] font-bold"
          >
            {clamped}%
          </text>
          <text
            x={CX}
            y={CY + 24}
            textAnchor="middle"
            className="fill-[var(--text-muted)] text-[10px]"
          >
            Ambang {DESIGN_TARGETS.earlyWarningPct}%
          </text>
        </svg>
      </div>
    </button>
  );
}
