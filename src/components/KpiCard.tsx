import type { ReactNode } from 'react';

interface KpiCardProps {
  label: string;
  value: string;
  target: string;
  icon?: ReactNode;
}

export function KpiCard({ label, value, target, icon }: KpiCardProps) {
  return (
    <div className="flex flex-col justify-between gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-muted)]">
        <span>{label}</span>
        {icon}
      </div>
      <div className="tabular-nums text-[32px] font-bold leading-tight text-[var(--text)]">
        {value}
      </div>
      <div className="text-xs text-[var(--text-muted)]">{target}</div>
    </div>
  );
}
