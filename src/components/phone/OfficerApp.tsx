import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  MapPin,
  Minus,
  Plus,
  Route,
  Truck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { MonitoringPoint, OfficerTask, PointStatus, TruckState } from '../../sim/store';
import { useSimStore } from '../../sim/store';
import { PhoneFrame } from '../PhoneFrame';
import { PhoneStatusBadge } from './PhoneStatusBadge';

type OfficerView = 'home' | 'manual';

const STATUS_RANK: Record<PointStatus, number> = {
  crit: 0,
  warn: 1,
  offline: 2,
  ok: 3,
};

const HIGHLIGHT_TYPES = new Set([
  'alert',
  'fill',
  'manual',
  'task-accepted',
  'checkin',
  'checkin-complete',
]);

function formatTruckLabel(label: string): string {
  const match = /^T(\d+)$/.exec(label);
  return match ? `Truk ${match[1]}` : label;
}

function sortedSensorPoints(points: MonitoringPoint[]): MonitoringPoint[] {
  return points
    .filter((point) => point.hasSensor)
    .slice()
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || b.fillPct - a.fillPct);
}

function cellClass(active: boolean): string {
  return active ? ' phone-highlight-ring' : '';
}

function AppHeader({
  title,
  subtitle,
  onBack,
}: {
  title: string;
  subtitle: string;
  onBack?: () => void;
}) {
  return (
    <header data-testid="officer-app-header" className="officer-app-header relative flex items-center gap-2 bg-[var(--p-accent)] px-4 py-3 text-white">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="-ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/75">
          Dinas Lingkungan Hidup
        </div>
        <h1 className="truncate text-[15px] font-bold leading-tight">{title}</h1>
        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-white/80">
          <span>{subtitle}</span>
          <span className="rounded-sm bg-white/15 px-1.5 py-0.5 font-semibold">Data ilustrasi</span>
        </div>
      </div>
    </header>
  );
}

function TaskCard({
  task,
  point,
  truck,
  pulse,
  onAccept,
}: {
  task: OfficerTask;
  point?: MonitoringPoint;
  truck?: TruckState;
  pulse: boolean;
  onAccept: () => void;
}) {
  return (
    <article
      data-testid="officer-task-card"
      className={`rounded-xl border-2 border-[var(--p-crit)] bg-[var(--p-surface)] p-3${cellClass(
        pulse,
      )}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-md bg-[color-mix(in_srgb,var(--p-crit)_10%,var(--p-surface))] px-1.5 py-0.5 text-[10px] font-bold text-[var(--p-crit)]">
          <BellRing className="h-3 w-3" aria-hidden="true" />
          Tugas baru
        </span>
        <span className="text-[10px] font-semibold text-[var(--p-muted)]">
          {truck ? formatTruckLabel(truck.label) : 'Truk 01'}
        </span>
      </div>

      <h2 className="mt-2 text-[17px] font-extrabold leading-tight text-[var(--p-text)]">
        {task.title} · 85%+
      </h2>
      <p className="mt-1 text-[11px] leading-snug text-[var(--p-muted)]">
        {point?.name ?? 'TPS3R 1'} melewati ambang peringatan dini. Konfirmasi untuk menuju lokasi.
      </p>

      <button
        type="button"
        data-testid="accept-task"
        onClick={onAccept}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--p-accent)] px-3 py-2 text-[13px] font-bold text-white transition-colors hover:bg-[color-mix(in_srgb,var(--p-accent)_88%,black)]"
      >
        Terima tugas
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </article>
  );
}

function PriorityRow({
  point,
  canManual,
  onManual,
}: {
  point: MonitoringPoint;
  canManual: boolean;
  onManual: () => void;
}) {
  return (
    <li className="flex items-center gap-2 py-2">
      <span
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--p-surface-2)] text-[var(--p-muted)]"
        aria-hidden="true"
      >
        <MapPin className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[12px] font-semibold text-[var(--p-text)]">
            {point.name}
          </span>
          {!point.hasSensor && (
            <span className="shrink-0 rounded-sm bg-[var(--p-surface-2)] px-1 py-0.5 text-[9px] font-semibold text-[var(--p-muted)]">
              non-sensor
            </span>
          )}
        </div>
        <div className="mt-1 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--p-surface-2)]">
            <div
              className="h-full rounded-full"
              style={{
                width: `${point.fillPct}%`,
                backgroundColor: `var(--p-${point.status === 'crit' ? 'crit' : point.status === 'warn' ? 'warn' : point.status === 'offline' ? 'offline' : 'ok'})`,
              }}
            />
          </div>
          <span className="tabular-nums w-8 text-right text-[10px] font-bold text-[var(--p-text)]">
            {point.fillPct}%
          </span>
        </div>
      </div>
      <PhoneStatusBadge status={point.status} />
      {canManual && (
        <button
          type="button"
          onClick={onManual}
          aria-label={`Input manual ${point.name}`}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--p-border)] text-[var(--p-muted)] transition-colors hover:border-[var(--p-accent)] hover:text-[var(--p-accent)]"
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

function HomeScreen({
  tasks,
  points,
  trucks,
  lastEventAt,
  lastEventRef,
  onManual,
}: {
  tasks: OfficerTask[];
  points: MonitoringPoint[];
  trucks: TruckState[];
  lastEventAt: number;
  lastEventRef: string | null;
  onManual: (pointId: string) => void;
}) {
  const storeAcceptTask = useSimStore((state) => state.acceptTask);
  const newTask = tasks.find((task) => task.status === 'baru');
  const newTaskPoint = newTask ? points.find((point) => point.id === newTask.pointId) : undefined;
  const newTaskTruck = newTask ? trucks.find((truck) => truck.id === newTask.truckId) : undefined;
  const sensors = useMemo(() => sortedSensorPoints(points), [points]);
  const manualPoints = points.filter((point) => !point.hasSensor);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppHeader title="Petugas lapangan · Truk 01" subtitle="Pemantauan titik kritis" />
      <div className="phone-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-7 pt-3">
        {newTask && newTaskPoint ? (
          <TaskCard
            key={`${newTask.id}-${lastEventAt}`}
            task={newTask}
            point={newTaskPoint}
            truck={newTaskTruck}
            pulse={
              !!lastEventRef &&
              (lastEventRef === newTaskPoint.id || lastEventRef === newTask.id)
            }
            onAccept={() => storeAcceptTask(newTask.id)}
          />
        ) : (
          <div
            data-testid="officer-empty-task"
            className="rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-surface)] px-4 py-5 text-center"
          >
            <ClipboardList
              className="mx-auto h-7 w-7 text-[var(--p-muted)]"
              aria-hidden="true"
            />
            <p className="mt-2 text-[12px] font-semibold leading-snug text-[var(--p-text)]">
              Belum ada tugas. Sistem memantau titik kritis.
            </p>
            <p className="mt-1 text-[10px] text-[var(--p-muted)]">
              Notifikasi akan muncul saat titik melewati 85%.
            </p>
          </div>
        )}

        <section className="mt-4" aria-labelledby="priority-heading">
          <div className="flex items-center justify-between">
            <h2
              id="priority-heading"
              className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--p-muted)]"
            >
              Daftar titik prioritas
            </h2>
            <span className="text-[9px] font-medium text-[var(--p-muted)]">
              Kritis → normal
            </span>
          </div>
          <ul className="mt-1 divide-y divide-[var(--p-border)] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface)] px-3">
            {sensors.map((point) => (
              <PriorityRow
                key={point.id}
                point={point}
                canManual={!point.online || point.source === 'manual'}
                onManual={() => onManual(point.id)}
              />
            ))}
          </ul>
        </section>

        <section className="mt-4" aria-labelledby="manual-heading">
          <h2
            id="manual-heading"
            className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--p-muted)]"
          >
            Titik non-sensor
          </h2>
          <ul className="mt-1 divide-y divide-[var(--p-border)] rounded-xl border border-[var(--p-border)] bg-[var(--p-surface)] px-3">
            {manualPoints.map((point) => (
              <PriorityRow
                key={point.id}
                point={point}
                canManual
                onManual={() => onManual(point.id)}
              />
            ))}
          </ul>
        </section>

        <p className="mt-4 flex items-center justify-center gap-1 text-[9px] text-[var(--p-muted)]">
          <Truck className="h-3 w-3" aria-hidden="true" />
          Sinkron dengan dashboard · Data ilustrasi
        </p>
      </div>
    </div>
  );
}

function EnRouteScreen({
  task,
  point,
  pulse,
  onCheckIn,
}: {
  task: OfficerTask;
  point?: MonitoringPoint;
  pulse: boolean;
  onCheckIn: () => void;
}) {
  const steps = [
    { label: 'Berangkat dari depo', done: true },
    { label: 'Menuju titik', done: true },
    { label: 'Check-in lokasi', done: false },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppHeader title="Petugas lapangan · Truk 01" subtitle="Tugas diterima" />
      <div className="phone-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-7 pt-3">
        <div
          className={`rounded-xl border border-[var(--p-border)] bg-[var(--p-surface)] p-3${
            pulse ? ' phone-highlight-ring' : ''
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--p-accent-soft)] text-[var(--p-accent)]">
              <Route className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--p-accent)]">
                Menuju lokasi
              </div>
              <h2 className="truncate text-[17px] font-extrabold text-[var(--p-text)]">
                {point?.name ?? task.title.replace('Angkut ', '')}
              </h2>
            </div>
          </div>

          <ol className="mt-4 space-y-2.5">
            {steps.map((step, index) => (
              <li key={step.label} className="flex items-center gap-2.5">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border text-[9px] font-bold ${
                    step.done
                      ? 'border-[var(--p-ok)] bg-[var(--p-ok)] text-white'
                      : 'border-[var(--p-border)] bg-[var(--p-surface-2)] text-[var(--p-muted)]'
                  }`}
                >
                  {step.done ? <Check className="h-3 w-3" aria-hidden="true" /> : index + 1}
                </span>
                <span
                  className={`text-[12px] font-medium ${
                    step.done ? 'text-[var(--p-text)]' : 'text-[var(--p-muted)]'
                  }`}
                >
                  {step.label}
                </span>
              </li>
            ))}
          </ol>

          <div className="mt-4 flex items-center justify-between rounded-lg bg-[var(--p-surface-2)] px-2.5 py-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[var(--p-muted)]">
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              Estimasi 12 mnt
            </span>
            <span className="text-[9px] font-semibold text-[var(--p-muted)]">Data ilustrasi</span>
          </div>

          <button
            type="button"
            data-testid="checkin-button"
            onClick={onCheckIn}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--p-accent)] px-3 py-2.5 text-[14px] font-bold text-white transition-colors hover:bg-[color-mix(in_srgb,var(--p-accent)_88%,black)]"
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
            Check-in lokasi
          </button>
        </div>

        <p className="mt-3 text-center text-[9px] leading-relaxed text-[var(--p-muted)]">
          Check-in menurunkan keterisian titik menjadi 15% dan menutup peringatan.
        </p>
      </div>
    </div>
  );
}

function SuccessScreen({
  task,
  point,
  pulse,
  onBack,
}: {
  task: OfficerTask;
  point?: MonitoringPoint;
  pulse: boolean;
  onBack: () => void;
}) {
  const displayFill = point?.targetFill ?? point?.fillPct ?? 15;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppHeader title="Petugas lapangan · Truk 01" subtitle="Pengangkutan" />
      <div
        data-testid="officer-success"
        className="phone-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-7 pt-3"
      >
        <div
          className={`rounded-xl border border-[var(--p-border)] bg-[var(--p-surface)] p-4 text-center${
            pulse ? ' phone-highlight-ring' : ''
          }`}
        >
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--p-ok)_12%,var(--p-surface))]">
            <CheckCircle2 className="h-8 w-8 text-[var(--p-ok)]" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-[19px] font-extrabold leading-tight text-[var(--p-text)]">
            Pengangkutan selesai
          </h2>
          <p className="mt-1 text-[11px] leading-relaxed text-[var(--p-muted)]">
            {point?.name ?? task.title.replace('Angkut ', '')} sudah dikosongkan.
          </p>

          <div className="mt-4 rounded-lg bg-[var(--p-surface-2)] px-3 py-3">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--p-muted)]">
              Keterisian baru
            </div>
            <div className="tabular-nums mt-1 text-[32px] font-extrabold leading-none text-[var(--p-ok)]">
              {displayFill}%
            </div>
            <div className="mt-1 text-[9px] text-[var(--p-muted)]">
              {point?.targetFill !== null ? 'Menuju 15%' : 'Status kembali normal'} · Data ilustrasi
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="mt-4 w-full rounded-lg border border-[var(--p-border)] bg-[var(--p-surface)] px-3 py-2 text-[13px] font-bold text-[var(--p-text)] transition-colors hover:bg-[var(--p-surface-2)]"
          >
            Kembali
          </button>
        </div>
      </div>
    </div>
  );
}

function ManualScreen({
  point,
  onBack,
}: {
  point: MonitoringPoint;
  onBack: () => void;
}) {
  const submitManualReading = useSimStore((state) => state.submitManualReading);
  const [fill, setFill] = useState(point.fillPct);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setFill(point.fillPct);
    setSaved(false);
  }, [point.id, point.fillPct]);

  const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppHeader title="Input manual" subtitle="Titik non-sensor" onBack={onBack} />
      <div className="phone-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-7 pt-3">
        <div className="rounded-xl border border-[var(--p-border)] bg-[var(--p-surface)] p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="truncate text-[15px] font-extrabold text-[var(--p-text)]">
                {point.name}
              </h2>
              <p className="text-[10px] text-[var(--p-muted)]">Sumber saat ini: manual</p>
            </div>
            <PhoneStatusBadge status={point.status} />
          </div>

          <label className="mt-4 block text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--p-muted)]">
            Keterisian (%)
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <button
              type="button"
              aria-label="Kurangi 5 persen"
              onClick={() => setFill((value) => clamp(value - 5))}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-2)] text-[var(--p-text)]"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <input
              type="number"
              min={0}
              max={100}
              value={fill}
              onChange={(event) => setFill(clamp(Number(event.target.value)))}
              aria-label="Keterisian manual"
              className="tabular-nums h-10 min-w-0 flex-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface)] px-3 text-center text-[20px] font-extrabold text-[var(--p-text)]"
            />
            <button
              type="button"
              aria-label="Tambah 5 persen"
              onClick={() => setFill((value) => clamp(value + 5))}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-2)] text-[var(--p-text)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            data-testid="submit-manual-reading"
            onClick={() => {
              submitManualReading(point.id, fill);
              setSaved(true);
            }}
            className="mt-4 w-full rounded-lg bg-[var(--p-accent)] px-3 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-[color-mix(in_srgb,var(--p-accent)_88%,black)]"
          >
            Kirim input manual
          </button>

          {saved && (
            <p
              role="status"
              className="mt-2 flex items-center justify-center gap-1 text-[10px] font-semibold text-[var(--p-ok)]"
            >
              <Check className="h-3 w-3" aria-hidden="true" />
              Input manual tersimpan · Data ilustrasi
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function OfficerApp() {
  const tasks = useSimStore((state) => state.tasks);
  const points = useSimStore((state) => state.points);
  const trucks = useSimStore((state) => state.trucks);
  const notifications = useSimStore((state) => state.notifications);
  const lastEvent = useSimStore((state) => state.lastEvent);
  const checkIn = useSimStore((state) => state.checkIn);
  const markNotificationRead = useSimStore((state) => state.markNotificationRead);

  const [view, setView] = useState<OfficerView>('home');
  const [manualPointId, setManualPointId] = useState<string | null>(null);
  const [dismissedTaskId, setDismissedTaskId] = useState<string | null>(null);

  const activeTask =
    tasks.find((task) => task.status === 'diterima') ??
    tasks.find((task) => task.status === 'baru') ??
    tasks.find((task) => task.status === 'selesai' && task.id !== dismissedTaskId);
  const taskPoint = activeTask
    ? points.find((point) => point.id === activeTask.pointId)
    : undefined;
  const manualPoint = manualPointId
    ? points.find((point) => point.id === manualPointId)
    : undefined;

  const unread = notifications.find(
    (notification) => notification.audience === 'petugas' && !notification.read,
  );

  const pulseTask =
    !!activeTask &&
    !!lastEvent &&
    HIGHLIGHT_TYPES.has(lastEvent.type) &&
    (lastEvent.refId === activeTask.id || lastEvent.refId === activeTask.pointId);

  const banner = (
    <AnimatePresence>
      {unread && (
        <motion.button
          key={unread.id}
          type="button"
          initial={{ opacity: 0, y: -16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -16, scale: 0.98 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          onClick={() => markNotificationRead(unread.id)}
          data-testid="officer-notification"
          aria-label={`${unread.title}. Ketuk untuk membaca.`}
            className={`pointer-events-auto flex w-full items-start gap-2 rounded-xl border border-[var(--p-accent)] bg-[var(--p-surface)] px-3 py-2 text-left shadow-lg${
            lastEvent?.refId === unread.refId ? ' phone-highlight-ring' : ''
          }`}
        >
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--p-accent-soft)] text-[var(--p-accent)]">
            <BellRing className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11px] font-extrabold text-[var(--p-text)]">
              {unread.title}
            </span>
            <span className="block truncate text-[10px] text-[var(--p-muted)]">{unread.body}</span>
          </span>
          <span className="mt-1 shrink-0 text-[9px] font-semibold text-[var(--p-accent)]">
            Ketuk
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  );

  let content;
  if (view === 'manual' && manualPoint) {
    content = <ManualScreen point={manualPoint} onBack={() => setView('home')} />;
  } else if (activeTask && activeTask.status === 'diterima') {
    content = (
      <EnRouteScreen
        task={activeTask}
        point={taskPoint}
        pulse={pulseTask}
        onCheckIn={() => checkIn(activeTask.id)}
      />
    );
  } else if (activeTask && activeTask.status === 'selesai') {
    content = (
      <SuccessScreen
        task={activeTask}
        point={taskPoint}
        pulse={!!lastEvent && HIGHLIGHT_TYPES.has(lastEvent.type) && lastEvent.refId === activeTask.pointId}
        onBack={() => setDismissedTaskId(activeTask.id)}
      />
    );
  } else {
    content = (
      <HomeScreen
        tasks={tasks}
        points={points}
        trucks={trucks}
        lastEventAt={lastEvent?.at ?? 0}
        lastEventRef={lastEvent?.refId ?? null}
        onManual={(pointId) => {
          setManualPointId(pointId);
          setView('manual');
        }}
      />
    );
  }

  return (
    <PhoneFrame data-testid="officer-phone" banner={banner} bannerActive={!!unread}>
      {pulseTask && activeTask && activeTask.status === 'baru' ? (
        <div key={`task-pulse-${lastEvent?.at}`} className="pointer-events-none absolute inset-0">
          <span className="sr-only">Tugas tersorot</span>
        </div>
      ) : null}
      {content}
    </PhoneFrame>
  );
}
