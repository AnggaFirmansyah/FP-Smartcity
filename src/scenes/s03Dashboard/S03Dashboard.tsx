import {
  Activity,
  AlertTriangle,
  Bell,
  Bike,
  Clock,
  History,
  Layers,
  Truck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Theme } from '../../app/theme';
import { Gauge } from '../../components/Gauge';
import { KpiCard } from '../../components/KpiCard';
import { type MapLayers, MapView } from '../../components/MapView';
import { DESIGN_TARGETS } from '../../data/facts';
import { formatSimTime } from '../../sim/clock';
import {
  useSimStore,
  type AuditEntry,
  type GerobagState,
  type MonitoringPoint,
  type SimAlert,
  type TruckActivity,
  type TruckState,
} from '../../sim/store';

interface S03DashboardProps {
  theme: Theme;
  cleanMode: boolean;
  demoMode: boolean;
  /** Narrower split-view variant; same cards and logic. */
  compact?: boolean;
  defaultLayers?: Partial<MapLayers>;
}

const LAYER_LABELS: { key: keyof MapLayers; label: string }[] = [
  { key: 'alur', label: 'Alur' },
  { key: 'armada', label: 'Armada' },
  { key: 'laporan', label: 'Laporan' },
  { key: 'petaDasar', label: 'Peta dasar' },
];

const TRUCK_STATE_META: Record<TruckActivity, { label: string; color: string }> = {
  idle: { label: 'Siaga', color: 'var(--text-muted)' },
  enroute: { label: 'Menuju', color: 'var(--accent)' },
  atPoint: { label: 'Di titik', color: 'var(--ok)' },
};

function assignedPointName(
  points: MonitoringPoint[],
  assignedPointId: string | null,
): string {
  if (!assignedPointId) return '—';
  return points.find((point) => point.id === assignedPointId)?.name ?? '—';
}

function FleetCard({
  points,
  trucks,
  gerobags,
}: {
  points: MonitoringPoint[];
  trucks: TruckState[];
  gerobags: GerobagState[];
}) {
  return (
    <div
      data-testid="fleet-card"
      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
          <Truck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <span>Armada</span>
        </div>
        <span className="text-[10px] text-[var(--text-muted)]">Data ilustrasi</span>
      </div>

      <ul className="mt-1.5 divide-y divide-[var(--border)]/70">
        {trucks.map((truck) => {
          const state = TRUCK_STATE_META[truck.state];
          return (
            <li
              key={truck.id}
              className="grid grid-cols-[52px_68px_1fr] items-center gap-2 py-1.5 text-[11px]"
            >
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text)]">
                <Truck className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                {truck.label}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: state.color }}
                  aria-hidden="true"
                />
                {state.label}
              </span>
              <span
                className="truncate text-right text-[var(--text-muted)]"
                title={assignedPointName(points, truck.assignedPointId)}
              >
                {assignedPointName(points, truck.assignedPointId)}
              </span>
            </li>
          );
        })}

        {gerobags.map((gerobag) => {
          const state = TRUCK_STATE_META[gerobag.state];
          return (
            <li
              key={gerobag.id}
              className="grid grid-cols-[52px_68px_1fr] items-center gap-2 py-1.5 text-[11px]"
            >
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text)]">
                <Bike className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                {gerobag.label}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: state.color }}
                  aria-hidden="true"
                />
                {state.label}
              </span>
              <span
                className="truncate text-right text-[var(--text-muted)]"
                title={assignedPointName(points, gerobag.assignedPointId)}
              >
                {assignedPointName(points, gerobag.assignedPointId)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface FeedItem {
  id: string;
  timeMin: number;
  kind: 'alert' | 'audit';
  text: string;
}

function ActivityFeed({ alerts, auditLog }: { alerts: SimAlert[]; auditLog: AuditEntry[] }) {
  const items = useMemo<FeedItem[]>(() => {
    const alertItems: FeedItem[] = alerts.map((alert) => ({
      id: alert.id,
      timeMin: alert.createdAtMin,
      kind: 'alert',
      text: alert.message,
    }));
    const auditItems: FeedItem[] = auditLog.map((entry) => ({
      id: entry.id,
      timeMin: entry.timeMin,
      kind: 'audit',
      text: `${entry.action} · ${entry.detail}`,
    }));
    return [...alertItems, ...auditItems]
      .sort((a, b) => b.timeMin - a.timeMin)
      .slice(0, 24);
  }, [alerts, auditLog]);

  return (
    <div
      data-testid="activity-card"
      className="flex h-[200px] flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
          <History className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <span>Peringatan &amp; aktivitas</span>
        </div>
        <span className="tabular-nums rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
          {items.length}
        </span>
      </div>

      <div className="mt-1.5 min-h-0 flex-1 overflow-y-auto pr-1">
        {items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 px-3 text-center">
            <Bell className="h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
              Belum ada peringatan. Sistem memantau 4 titik kritis.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)]/70">
            {items.map((item) => {
              const isAlert = item.kind === 'alert';
              return (
                <li key={item.id} className="flex items-start gap-2 py-1.5 text-[11px]">
                  {isAlert ? (
                    <AlertTriangle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--crit)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Activity
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="min-w-0 flex-1 leading-snug text-[var(--text)]">
                    {item.text}
                  </span>
                  <span className="tabular-nums shrink-0 text-[10px] text-[var(--text-muted)]">
                    {formatSimTime(item.timeMin)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function S03Dashboard({
  theme,
  cleanMode,
  demoMode,
  compact = false,
  defaultLayers,
}: S03DashboardProps) {
  const points = useSimStore((s) => s.points);
  const trucks = useSimStore((s) => s.trucks);
  const gerobags = useSimStore((s) => s.gerobags);
  const reports = useSimStore((s) => s.reports);
  const kpi = useSimStore((s) => s.kpi);
  const alerts = useSimStore((s) => s.alerts);
  const auditLog = useSimStore((s) => s.auditLog);
  const lastEvent = useSimStore((s) => s.lastEvent);

  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [layers, setLayers] = useState<MapLayers>(() => ({
    alur: true,
    armada: true,
    laporan: true,
    petaDasar: false,
    ...defaultLayers,
  }));

  const sensorPoints = useMemo(() => points.filter((point) => point.hasSensor), [points]);
  const activeAlert = alerts.find((alert) => alert.resolvedAtMin === null);
  const highlightPointId =
    lastEvent &&
    ['alert', 'fill', 'manual', 'checkin', 'checkin-complete', 'task-accepted'].includes(
      lastEvent.type,
    )
      ? lastEvent.refId
      : null;
  const highlightReportId = lastEvent?.type === 'report' ? lastEvent.refId : null;

  const toggleLayer = (key: keyof MapLayers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section
      aria-label="Dashboard Pemantauan Normal"
      data-testid="dashboard"
      data-compact={compact ? 'true' : 'false'}
      className={`grid min-h-0 w-full flex-1 grid-cols-1 gap-4 ${
        compact
          ? 'lg:grid-cols-[1.35fr_1fr] lg:gap-3'
          : 'lg:grid-cols-[1.65fr_1fr]'
      }`}
    >
      <div className="flex min-h-[420px] flex-col">
        <MapView
          theme={theme}
          points={sensorPoints}
          trucks={trucks}
          reports={reports}
          layers={layers}
          selectedPointId={selectedPointId}
          onSelectPoint={setSelectedPointId}
          cleanMode={cleanMode}
          demoMode={demoMode}
          resetViewSignal={0}
          highlightPointId={highlightPointId}
          highlightPointAt={lastEvent?.at ?? 0}
          highlightReportId={highlightReportId}
          highlightReportAt={lastEvent?.at ?? 0}
        />
      </div>

      <div
        data-testid="right-column"
        className={`flex min-h-0 flex-col overflow-y-auto pb-1 pr-1 ${
          compact ? 'gap-2' : 'gap-2.5'
        }`}
      >
        {activeAlert && (
          <div
            role="status"
            data-testid="dashboard-alert-banner"
            className="flex items-start gap-2 rounded-xl border border-[var(--crit)] bg-[color-mix(in_srgb,var(--crit)_10%,var(--surface))] px-3 py-2.5"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--crit)]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-[var(--crit)]">Peringatan dini</div>
              <p className="mt-0.5 text-[11px] leading-snug text-[var(--text)]">
                {activeAlert.message.replace('Peringatan dini: ', '')}
              </p>
            </div>
            <span className="tabular-nums shrink-0 text-[10px] text-[var(--text-muted)]">
              {formatSimTime(activeAlert.createdAtMin)}
            </span>
          </div>
        )}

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
                  data-testid={key === 'petaDasar' ? 'layer-peta-dasar' : `layer-${key}`}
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

        <div className="grid grid-cols-3 gap-2.5">
          <KpiCard
            dense={compact}
            label="Uptime Sensor"
            value={`${kpi.uptimePct.toFixed(1)}%`}
            target={`Target ≥ ${DESIGN_TARGETS.uptimePctMin}%`}
            icon={<Activity className="h-4 w-4 text-[var(--ok)]" aria-hidden="true" />}
          />
          <KpiCard
            dense={compact}
            label="Latensi"
            value={`${kpi.latencyMinutes} mnt`}
            target={`Target ≤ ${DESIGN_TARGETS.sensorLatencyMinutesMax} mnt`}
            icon={<Clock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />}
          />
          <KpiCard
            dense={compact}
            label="Peringatan"
            value={String(kpi.alertCount)}
            target="Hari ini"
            icon={<Bell className="h-4 w-4 text-[var(--warn)]" aria-hidden="true" />}
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {sensorPoints.map((pt) => (
            <Gauge
              key={`${pt.id}-${highlightPointId === pt.id ? lastEvent?.at ?? 0 : 'idle'}`}
              name={pt.name}
              fillPct={pt.fillPct}
              status={pt.status}
              source={pt.source}
              selected={selectedPointId === pt.id}
              highlighted={highlightPointId === pt.id}
              testId={`gauge-${pt.id}`}
              pointId={pt.id}
              dense={compact}
              onSelect={() => setSelectedPointId(pt.id === selectedPointId ? null : pt.id)}
            />
          ))}
        </div>

        <FleetCard points={points} trucks={trucks} gerobags={gerobags} />
        <ActivityFeed alerts={alerts} auditLog={auditLog} />
      </div>
    </section>
  );
}
