import { Activity, Bell, Clock, Layers } from 'lucide-react';
import { useState } from 'react';
import type { Theme } from '../../app/theme';
import { Gauge } from '../../components/Gauge';
import { KpiCard } from '../../components/KpiCard';
import { type MapLayers, MapView } from '../../components/MapView';
import { DESIGN_TARGETS } from '../../data/facts';
import { useSimStore } from '../../sim/store';

interface S03DashboardProps {
  theme: Theme;
}

const LAYER_LABELS: { key: keyof MapLayers; label: string }[] = [
  { key: 'alur', label: 'Alur' },
  { key: 'armada', label: 'Armada' },
  { key: 'laporan', label: 'Laporan' },
];

export function S03Dashboard({ theme }: S03DashboardProps) {
  const points = useSimStore((s) => s.points);
  const trucks = useSimStore((s) => s.trucks);
  const reports = useSimStore((s) => s.reports);
  const kpi = useSimStore((s) => s.kpi);

  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [layers, setLayers] = useState<MapLayers>({
    alur: true,
    armada: true,
    laporan: true,
  });

  const toggleLayer = (key: keyof MapLayers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section
      aria-label="Dashboard Pemantauan Normal"
      className="grid w-full flex-1 grid-cols-1 gap-4 lg:grid-cols-[1.65fr_1fr]"
    >
      <div className="flex min-h-[440px] flex-col">
        <MapView
          theme={theme}
          points={points}
          trucks={trucks}
          reports={reports}
          layers={layers}
          selectedPointId={selectedPointId}
          onSelectPoint={setSelectedPointId}
        />
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
            <Layers className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Layer Peta</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {LAYER_LABELS.map(({ key, label }) => {
              const active = layers[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleLayer(key)}
                  aria-pressed={active}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] font-semibold text-[var(--bg)]'
                      : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
            <span className="ml-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[11px] text-[var(--text-muted)]">
              Data ilustrasi
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <KpiCard
            label="Uptime Sensor"
            value={`${kpi.uptimePct.toFixed(1)}%`}
            target={`Target >= ${DESIGN_TARGETS.uptimePctMin}%`}
            icon={<Activity className="h-4 w-4 text-[var(--ok)]" aria-hidden="true" />}
          />
          <KpiCard
            label="Latensi"
            value={`${kpi.latencyMinutes} mnt`}
            target={`Target <= ${DESIGN_TARGETS.sensorLatencyMinutesMax} mnt`}
            icon={<Clock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />}
          />
          <KpiCard
            label="Peringatan"
            value={String(kpi.alertCount)}
            target="Hari ini"
            icon={<Bell className="h-4 w-4 text-[var(--warn)]" aria-hidden="true" />}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {points.map((pt) => (
            <Gauge
              key={pt.id}
              name={pt.name}
              fillPct={pt.fillPct}
              status={pt.status}
              source={pt.source}
              selected={selectedPointId === pt.id}
              onSelect={() => setSelectedPointId(pt.id === selectedPointId ? null : pt.id)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
