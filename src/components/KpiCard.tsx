import type { ReactNode } from 'react';

interface KpiCardProps {
  label: string;
  value: string;
  target: string;
  icon?: ReactNode;
  /** Tighter typography for the narrow split-view dashboard. */
  dense?: boolean;
}

export function KpiCard({ label, value, target, icon, dense = false }: KpiCardProps) {
  return (
    <div
      className={`flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] ${
        dense ? 'gap-0.5 p-2' : 'gap-1 p-3.5'
      }`}
    >
      <div
        className={`flex items-center justify-between gap-1 font-medium text-[var(--text-muted)] ${
          dense ? 'text-[10px] leading-tight' : 'text-xs'
        }`}
      >
        <span>{label}</span>
        {icon}
      </div>
      <div
        className={`tabular-nums whitespace-nowrap font-bold leading-tight text-[var(--text)] ${
          dense ? 'text-[20px]' : 'text-[32px]'
        }`}
      >
        {value}
      </div>
      <div
        className={`text-[var(--text-muted)] ${dense ? 'text-[9px] leading-tight' : 'text-xs'}`}
      >
        {target}
      </div>
    </div>
  );
}
