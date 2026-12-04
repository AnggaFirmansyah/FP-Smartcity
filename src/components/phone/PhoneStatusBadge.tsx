import { AlertTriangle, CheckCircle2, OctagonAlert, WifiOff } from 'lucide-react';
import type { PointStatus } from '../../sim/store';

const STATUS_CONFIG: Record<
  PointStatus,
  { label: string; color: string; Icon: typeof CheckCircle2 }
> = {
  ok: { label: 'Normal', color: 'var(--p-ok)', Icon: CheckCircle2 },
  warn: { label: 'Waspada', color: 'var(--p-warn)', Icon: AlertTriangle },
  crit: { label: 'Kritis', color: 'var(--p-crit)', Icon: OctagonAlert },
  offline: { label: 'Offline', color: 'var(--p-offline)', Icon: WifiOff },
};

export function PhoneStatusBadge({ status }: { status: PointStatus }) {
  const { label, color, Icon } = STATUS_CONFIG[status];
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold"
      style={{
        color,
        borderColor: color,
        backgroundColor: `color-mix(in srgb, ${color} 9%, var(--p-surface))`,
      }}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  );
}
