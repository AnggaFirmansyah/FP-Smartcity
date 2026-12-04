import { AlertTriangle, CheckCircle2, OctagonAlert, WifiOff } from 'lucide-react';
import type { PointStatus } from '../sim/store';

interface StatusBadgeProps {
  status: PointStatus;
  compact?: boolean;
}

const STATUS_CONFIG: Record<
  PointStatus,
  { label: string; colorVar: string; Icon: typeof CheckCircle2 }
> = {
  ok: { label: 'Normal', colorVar: 'var(--ok)', Icon: CheckCircle2 },
  warn: { label: 'Waspada', colorVar: 'var(--warn)', Icon: AlertTriangle },
  crit: { label: 'Kritis', colorVar: 'var(--crit)', Icon: OctagonAlert },
  offline: { label: 'Offline', colorVar: 'var(--offline)', Icon: WifiOff },
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const { label, colorVar, Icon } = STATUS_CONFIG[status];
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold"
      style={{
        color: colorVar,
        borderColor: colorVar,
        backgroundColor: `color-mix(in srgb, ${colorVar} 12%, transparent)`,
      }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {!compact && <span>{label}</span>}
      {compact && <span className="sr-only">{label}</span>}
    </span>
  );
}
