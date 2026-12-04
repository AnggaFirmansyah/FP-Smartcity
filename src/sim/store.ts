import { create } from 'zustand';
import { DESIGN_TARGETS } from '../data/facts';
import {
  ILLUSTRATIVE_GEROBAG_SEEDS,
  ILLUSTRATIVE_KPI_BASELINE,
  ILLUSTRATIVE_TRUCK_SEEDS,
} from '../data/illustrative';
import { KEMANTREN_INFO } from '../data/kemantren';
import {
  INITIAL_MANUAL_POINTS,
  INITIAL_MONITORING_POINTS,
  type PointSource,
  type PointType,
} from '../data/points';
import { advanceClock, formatSimTime, INITIAL_CLOCK, type SimClock } from './clock';
import { samplePath, TRUCK_ROUTES, type TruckRoute } from './flow';

export type PointStatus = 'ok' | 'warn' | 'crit' | 'offline';
export type TruckActivity = 'idle' | 'enroute' | 'atPoint';
export type ReportStatus = 'diterima' | 'ditugaskan' | 'selesai';
export type ReportCategory = 'tumpukan' | 'pembuangan_liar';
export type TaskStatus = 'baru' | 'diterima' | 'selesai';
export type NotificationAudience = 'petugas' | 'warga';
export type UserRole =
  | 'dlh-kota'
  | 'dlh-bantul'
  | 'dlh-sleman'
  | 'psel'
  | 'dprd'
  | 'warga';

export interface MonitoringPoint {
  id: string;
  name: string;
  type: PointType;
  lat: number;
  lng: number;
  fillPct: number;
  status: PointStatus;
  online: boolean;
  lastHeartbeatMin: number;
  source: PointSource;
  alertArmed: boolean;
  hasSensor: boolean;
  /**
   * When set, `tick()` eases fillPct toward this value in three deterministic
   * steps (about 1.5 s at the demo clock cadence).
   */
  targetFill: number | null;
  fillTransitionRemaining: number;
}

export interface TruckState {
  id: string;
  label: string;
  lat: number;
  lng: number;
  state: TruckActivity;
  assignedPointId: string | null;
}

export interface GerobagState {
  id: string;
  label: string;
  state: TruckActivity;
  assignedPointId: string | null;
}

export interface SimAlert {
  id: string;
  pointId: string;
  message: string;
  createdAtMin: number;
  resolvedAtMin: number | null;
}

export interface OfficerTask {
  id: string;
  pointId: string;
  truckId: string;
  title: string;
  status: TaskStatus;
  /** Kept for backwards compatibility with the Phase 1 task shape. */
  accepted: boolean;
  completed: boolean;
}

export interface ResidentReport {
  id: string;
  category: ReportCategory;
  kemantren: string;
  locationLabel: string;
  lat: number;
  lng: number;
  note?: string;
  anonymous: boolean;
  reporterLabel: string;
  status: ReportStatus;
  createdAtMin: number;
  createdAt: string;
}

export interface SimNotification {
  id: string;
  audience: NotificationAudience;
  title: string;
  body: string;
  /** Simulation minutes since midnight. */
  time: number;
  read: boolean;
  refId?: string;
}

export interface AuditEntry {
  id: string;
  timeMin: number;
  actor: string;
  action: string;
  detail: string;
}

export interface SimEvent {
  type: string;
  refId: string;
  at: number;
}

export interface SimKpi {
  uptimePct: number;
  latencyMinutes: number;
  alertCount: number;
}

export interface SimState {
  clock: SimClock;
  points: MonitoringPoint[];
  trucks: TruckState[];
  gerobags: GerobagState[];
  alerts: SimAlert[];
  tasks: OfficerTask[];
  reports: ResidentReport[];
  notifications: SimNotification[];
  auditLog: AuditEntry[];
  role: UserRole;
  kpi: SimKpi;
  lastEvent: SimEvent | null;
}

export interface SubmitReportInput {
  category: ReportCategory | 'pembuangan-liar';
  kemantren?: string;
  locationLabel?: string;
  note?: string;
  anonymous: boolean;
  reporterLabel?: string;
}

export interface SimActions {
  tick: (deltaMinutes?: number) => void;
  setClockRunning: (running: boolean) => void;
  setClockSpeed: (speed: number) => void;
  triggerFill: (pointId: string, fillPct: number, source?: PointSource) => void;
  /** Manual-simulation controls; both delegate to triggerFill. */
  setFill: (pointId: string, fillPct: number) => void;
  bumpFill: (pointId: string, delta: number) => void;
  submitManualReading: (pointId: string, fillPct: number) => void;
  /** Accepts either a task id (Phase 2) or a point id (Phase 1 compatibility). */
  checkIn: (taskOrPointId: string, truckId?: string) => void;
  acceptTask: (taskId: string) => void;
  submitReport: (input: SubmitReportInput) => void;
  advanceReport: (reportId: string) => void;
  markNotificationRead: (notificationId: string) => void;
  setSensorOffline: (pointId: string, offline: boolean) => void;
  setRole: (role: UserRole) => void;
  resetSim: (override?: Partial<SimState>) => void;
}

export type SimStore = SimState & SimActions;

const EARLY_WARNING_PCT = DESIGN_TARGETS.earlyWarningPct; // 85
const REARM_BELOW_PCT = 80;
const CHECKIN_TARGET_FILL = 15;
const CHECKIN_TRANSITION_STEPS = 3;

export function derivePointStatus(fillPct: number, online: boolean): PointStatus {
  if (!online) return 'offline';
  if (fillPct >= EARLY_WARNING_PCT) return 'crit';
  if (fillPct >= 70) return 'warn';
  return 'ok';
}

function clampFill(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Deterministic ping-pong pose along the same curve drawn on the map.
 * Used for both the initial state and every simulation tick so a reset never
 * makes trucks jump off their line.
 */
function truckPose(route: TruckRoute, simMinutes: number, idx: number) {
  const phase = (((simMinutes / 45 + idx * 0.27) % 1) + 1) % 1;
  const pingPong = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
  const [lat, lng] = samplePath(route.path, pingPong);
  const atEndpoint = pingPong <= 0.02 || pingPong >= 0.98;
  return {
    state: atEndpoint ? ('atPoint' as const) : ('enroute' as const),
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
  };
}

function degreesDistance(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = a.lat - b.lat;
  const dLng = (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

/** Prefer an idle truck; when all are moving, use the closest available one. */
function nearestTruck(trucks: TruckState[], point: { lat: number; lng: number }): TruckState | null {
  if (trucks.length === 0) return null;
  const idle = trucks.filter((truck) => truck.state === 'idle');
  const pool = idle.length > 0 ? idle : trucks;
  return pool.reduce((best, truck) =>
    degreesDistance(truck, point) < degreesDistance(best, point) ? truck : best,
  );
}

export function createInitialSimState(override?: Partial<SimState>): SimState {
  const clock = override?.clock ?? { ...INITIAL_CLOCK };
  const points: MonitoringPoint[] = [...INITIAL_MONITORING_POINTS, ...INITIAL_MANUAL_POINTS].map(
    (seed) => {
      const fillPct = clampFill(seed.fillPct);
      return {
        id: seed.id,
        name: seed.name,
        type: seed.type,
        lat: seed.lat,
        lng: seed.lng,
        fillPct,
        status: derivePointStatus(fillPct, seed.online),
        online: seed.online,
        lastHeartbeatMin: clock.simMinutes,
        source: seed.source,
        alertArmed: fillPct < EARLY_WARNING_PCT,
        hasSensor: seed.hasSensor,
        targetFill: null,
        fillTransitionRemaining: 0,
      };
    },
  );

  const trucks: TruckState[] = ILLUSTRATIVE_TRUCK_SEEDS.map((t, idx) => {
    const route = TRUCK_ROUTES[t.id];
    if (!route) {
      return { ...t, state: 'idle' as const, assignedPointId: null };
    }
    return {
      ...t,
      ...truckPose(route, clock.simMinutes, idx),
      assignedPointId: route.pointId,
    };
  });

  const gerobags: GerobagState[] = ILLUSTRATIVE_GEROBAG_SEEDS.map((g) => ({ ...g }));

  return {
    clock,
    points,
    trucks,
    gerobags,
    alerts: [],
    tasks: [],
    reports: [],
    notifications: [],
    auditLog: [],
    role: 'dlh-kota',
    kpi: {
      uptimePct: ILLUSTRATIVE_KPI_BASELINE.uptimePct,
      latencyMinutes: ILLUSTRATIVE_KPI_BASELINE.latencyMinutes,
      alertCount: 0,
    },
    lastEvent: null,
    ...override,
  };
}

/**
 * Scene snapshots reuse the same initial state and alert/task shape, so S04
 * and S05 start from a deterministic, reproducible incident.
 */
export function createIncidentSnapshot(
  fillPct: number,
  options: { withTask?: boolean } = {},
): Partial<SimState> {
  const base = createInitialSimState();
  const now = base.clock.simMinutes;
  const points = base.points.map((point) =>
    point.id === 'tps3r-1'
      ? {
          ...point,
          fillPct: clampFill(fillPct),
          status: derivePointStatus(clampFill(fillPct), point.online),
          alertArmed: fillPct < EARLY_WARNING_PCT,
        }
      : point,
  );

  if (!options.withTask || fillPct < EARLY_WARNING_PCT) {
    return { points };
  }

  const target = points.find((point) => point.id === 'tps3r-1');
  if (!target) return { points };

  const truck = nearestTruck(base.trucks, target);
  const message = `Peringatan dini: ${target.name} mencapai 85%`;
  const task: OfficerTask = {
    id: 'task-1',
    pointId: target.id,
    truckId: truck?.id ?? 'armada-1',
    title: `Angkut ${target.name}`,
    status: 'baru',
    accepted: false,
    completed: false,
  };
  const notification: SimNotification = {
    id: 'notif-1',
    audience: 'petugas',
    title: `Tugas baru: Angkut ${target.name}`,
    body: `${target.fillPct}% · ${truck?.label ?? 'T01'} ditugaskan`,
    time: now,
    read: false,
    refId: target.id,
  };

  return {
    points,
    tasks: [task],
    alerts: [
      {
        id: 'alert-1',
        pointId: target.id,
        message,
        createdAtMin: now,
        resolvedAtMin: null,
      },
    ],
    notifications: [notification],
    kpi: { ...base.kpi, alertCount: 1 },
    lastEvent: { type: 'alert', refId: target.id, at: now },
  };
}

function appendAudit(
  log: AuditEntry[],
  timeMin: number,
  actor: string,
  action: string,
  detail: string,
): AuditEntry[] {
  const entry: AuditEntry = {
    id: `audit-${log.length + 1}`,
    timeMin,
    actor,
    action,
    detail,
  };
  return [entry, ...log];
}

function reportName(report: ResidentReport): string {
  return report.anonymous ? 'Anonim' : report.reporterLabel || 'Warga';
}

export function reportDisplayName(report: ResidentReport, role: UserRole): string {
  if (!report.anonymous) return report.reporterLabel || 'Warga';
  return role === 'dlh-kota' ? 'Anonim (admin)' : 'Anonim';
}

function kemantrenCentroid(name: string | undefined): {
  name: string;
  lat: number;
  lng: number;
} {
  const fallback =
    KEMANTREN_INFO.find((info) => info.name === 'Gondokusuman') ?? KEMANTREN_INFO[0];
  const match = KEMANTREN_INFO.find((info) => info.name === name) ?? fallback;
  return { name: match.name, lat: match.centroid[0], lng: match.centroid[1] };
}

export const useSimStore = create<SimStore>((set, get) => ({
  ...createInitialSimState(),

  tick: (deltaMinutes = 1) =>
    set((state) => {
      const nextClock = advanceClock(state.clock, deltaMinutes);
      const now = nextClock.simMinutes;
      const completedPointIds: string[] = [];

      const points = state.points.map((point) => {
        if (point.targetFill === null) return point;

        const remaining = Math.max(1, point.fillTransitionRemaining);
        const nextFill =
          remaining <= 1
            ? point.targetFill
            : clampFill(point.fillPct + (point.targetFill - point.fillPct) / remaining);
        const atTarget = remaining <= 1 || nextFill === point.targetFill;

        if (atTarget) {
          completedPointIds.push(point.id);
          return {
            ...point,
            fillPct: point.targetFill,
            status: derivePointStatus(point.targetFill, point.online),
            alertArmed: true,
            targetFill: null,
            fillTransitionRemaining: 0,
            lastHeartbeatMin: point.online ? now : point.lastHeartbeatMin,
          };
        }

        return {
          ...point,
          fillPct: nextFill,
          status: derivePointStatus(nextFill, point.online),
          fillTransitionRemaining: remaining - 1,
          lastHeartbeatMin: point.online ? now : point.lastHeartbeatMin,
        };
      });

      const alerts =
        completedPointIds.length === 0
          ? state.alerts
          : state.alerts.map((alert) =>
              completedPointIds.includes(alert.pointId) && alert.resolvedAtMin === null
                ? { ...alert, resolvedAtMin: now }
                : alert,
            );

      const trucks = state.trucks.map((truck, idx) => {
        const route = TRUCK_ROUTES[truck.id];
        const completingPointId =
          truck.assignedPointId && completedPointIds.includes(truck.assignedPointId)
            ? truck.assignedPointId
            : null;

        if (completingPointId && truck.state === 'atPoint') {
          return { ...truck, state: 'idle' as const, assignedPointId: null };
        }

        const hasActiveTransition = points.some(
          (point) => point.targetFill !== null && point.id === truck.assignedPointId,
        );
        if (hasActiveTransition && truck.state === 'atPoint') {
          return truck;
        }

        // A truck that finished a task stays at the point until dispatched again.
        if (truck.state === 'idle' && !truck.assignedPointId) {
          return truck;
        }

        if (!route) return truck;
        return {
          ...truck,
          ...truckPose(route, now, idx),
          assignedPointId: route.pointId,
        };
      });

      let auditLog = state.auditLog;
      let lastEvent = state.lastEvent;
      if (completedPointIds.length > 0) {
        const completed = points.find((point) => point.id === completedPointIds[0]);
        auditLog = appendAudit(
          auditLog,
          now,
          'petugas',
          'officer.complete',
          `${completed?.name ?? completedPointIds[0]} dikosongkan ke ${CHECKIN_TARGET_FILL}%`,
        );
        lastEvent = {
          type: 'checkin-complete',
          refId: completedPointIds[0],
          at: now,
        };
      }

      return {
        clock: nextClock,
        points,
        trucks,
        alerts,
        auditLog,
        lastEvent,
      };
    }),

  setClockRunning: (running) =>
    set((state) => ({
      clock: { ...state.clock, running },
      auditLog: appendAudit(
        state.auditLog,
        state.clock.simMinutes,
        state.role,
        running ? 'sim.play' : 'sim.pause',
        running ? 'Simulasi dijalankan' : 'Simulasi dijeda',
      ),
      lastEvent: { type: running ? 'sim-play' : 'sim-pause', refId: 'clock', at: state.clock.simMinutes },
    })),

  setClockSpeed: (speed) =>
    set((state) => ({
      clock: { ...state.clock, speed: Math.max(0.5, Math.min(16, speed)) },
      auditLog: appendAudit(
        state.auditLog,
        state.clock.simMinutes,
        state.role,
        'sim.speed',
        `Kecepatan simulasi ${speed}x`,
      ),
      lastEvent: { type: 'sim-speed', refId: 'clock', at: state.clock.simMinutes },
    })),

  triggerFill: (pointId, fillPct, source) =>
    set((state) => {
      const nextFill = clampFill(fillPct);
      let newAlerts = state.alerts;
      let newTasks = state.tasks;
      let newNotifications = state.notifications;
      let alertDelta = 0;
      let eventType = source === 'manual' ? 'manual' : 'fill';

      const points = state.points.map((pt) => {
        if (pt.id !== pointId) return pt;
        const nextSource = source ?? pt.source;
        const nextStatus = derivePointStatus(nextFill, pt.online);
        let nextArmed = pt.alertArmed;

        if (pt.online && nextFill >= EARLY_WARNING_PCT && pt.alertArmed) {
          nextArmed = false;
          alertDelta = 1;
          eventType = 'alert';
          const message = `Peringatan dini: ${pt.name} mencapai ${EARLY_WARNING_PCT}%`;
          const truck = nearestTruck(state.trucks, pt);
          const taskId = `task-${state.tasks.length + 1}`;

          newAlerts = [
            {
              id: `alert-${state.alerts.length + 1}`,
              pointId: pt.id,
              message,
              createdAtMin: state.clock.simMinutes,
              resolvedAtMin: null,
            },
            ...newAlerts,
          ];
          newTasks = [
            {
              id: taskId,
              pointId: pt.id,
              truckId: truck?.id ?? 'armada-1',
              title: `Angkut ${pt.name}`,
              status: 'baru',
              accepted: false,
              completed: false,
            },
            ...newTasks,
          ];
          newNotifications = [
            {
              id: `notif-${state.notifications.length + 1}`,
              audience: 'petugas',
              title: `Tugas baru: Angkut ${pt.name}`,
              body: `${nextFill}% · ${truck?.label ?? 'T01'} ditugaskan`,
              time: state.clock.simMinutes,
              read: false,
              refId: pt.id,
            },
            ...newNotifications,
          ];
        } else if (nextFill < REARM_BELOW_PCT) {
          nextArmed = true;
        }

        return {
          ...pt,
          fillPct: nextFill,
          source: nextSource,
          status: nextStatus,
          lastHeartbeatMin: pt.online ? state.clock.simMinutes : pt.lastHeartbeatMin,
          alertArmed: nextArmed,
        };
      });

      return {
        points,
        alerts: newAlerts,
        tasks: newTasks,
        notifications: newNotifications,
        kpi: {
          ...state.kpi,
          alertCount: state.kpi.alertCount + alertDelta,
        },
        auditLog: appendAudit(
          state.auditLog,
          state.clock.simMinutes,
          state.role,
          'point.fill',
          `${pointId} -> ${nextFill}%${source === 'manual' ? ' (manual)' : ''}`,
        ),
        lastEvent: {
          type: eventType,
          refId: pointId,
          at: state.clock.simMinutes,
        },
      };
    }),

  setFill: (pointId, fillPct) => get().triggerFill(pointId, fillPct),

  bumpFill: (pointId, delta) => {
    const point = get().points.find((candidate) => candidate.id === pointId);
    if (!point) return;
    get().triggerFill(pointId, point.fillPct + delta);
  },

  submitManualReading: (pointId, fillPct) =>
    get().triggerFill(pointId, fillPct, 'manual'),

  acceptTask: (taskId) =>
    set((state) => {
      const task = state.tasks.find((candidate) => candidate.id === taskId);
      if (!task || task.status !== 'baru') return state;

      const now = state.clock.simMinutes;
      const tasks = state.tasks.map((candidate) =>
        candidate.id === taskId
          ? {
              ...candidate,
              status: 'diterima' as const,
              accepted: true,
            }
          : candidate,
      );
      const trucks = state.trucks.map((truck) =>
        truck.id === task.truckId
          ? {
              ...truck,
              state: 'enroute' as const,
              assignedPointId: task.pointId,
            }
          : truck,
      );

      return {
        tasks,
        trucks,
        auditLog: appendAudit(
          state.auditLog,
          now,
          'petugas',
          'officer.accept',
          `Tugas ${task.title} diterima`,
        ),
        lastEvent: { type: 'task-accepted', refId: task.pointId, at: now },
      };
    }),

  checkIn: (taskOrPointId, legacyTruckId) =>
    set((state) => {
      const now = state.clock.simMinutes;
      const task = state.tasks.find((candidate) => candidate.id === taskOrPointId);

      if (task) {
        if (task.status !== 'diterima') return state;
        const target = state.points.find((point) => point.id === task.pointId);
        if (!target) return state;

        const points = state.points.map((point) =>
          point.id === task.pointId
            ? {
                ...point,
                targetFill: CHECKIN_TARGET_FILL,
                fillTransitionRemaining: CHECKIN_TRANSITION_STEPS,
              }
            : point,
        );
        const tasks = state.tasks.map((candidate) =>
          candidate.id === task.id
            ? { ...candidate, status: 'selesai' as const, completed: true }
            : candidate,
        );
        const trucks = state.trucks.map((truck) =>
          truck.id === task.truckId
            ? {
                ...truck,
                lat: target.lat,
                lng: target.lng,
                state: 'atPoint' as const,
                assignedPointId: target.id,
              }
            : truck,
        );

        return {
          points,
          tasks,
          trucks,
          auditLog: appendAudit(
            state.auditLog,
            now,
            'petugas',
            'officer.checkin',
            `Check-in lokasi ${target.name}; pengosongan menuju ${CHECKIN_TARGET_FILL}%`,
          ),
          lastEvent: { type: 'checkin', refId: target.id, at: now },
        };
      }

      // Phase 1 compatibility: calling checkIn with a point id clears it immediately.
      const target = state.points.find((point) => point.id === taskOrPointId);
      if (!target) return state;

      const points = state.points.map((point) =>
        point.id === taskOrPointId
          ? {
              ...point,
              fillPct: CHECKIN_TARGET_FILL,
              status: derivePointStatus(CHECKIN_TARGET_FILL, point.online),
              alertArmed: true,
              targetFill: null,
              fillTransitionRemaining: 0,
              lastHeartbeatMin: now,
            }
          : point,
      );
      const alerts = state.alerts.map((alert) =>
        alert.pointId === taskOrPointId && alert.resolvedAtMin === null
          ? { ...alert, resolvedAtMin: now }
          : alert,
      );
      const trucks = state.trucks.map((truck) =>
        legacyTruckId && truck.id === legacyTruckId
          ? {
              ...truck,
              lat: target.lat,
              lng: target.lng,
              state: 'idle' as const,
              assignedPointId: null,
            }
          : truck,
      );

      return {
        points,
        alerts,
        trucks,
        auditLog: appendAudit(
          state.auditLog,
          now,
          'petugas',
          'officer.checkin',
          `Check-in lokasi ${target.name} (${CHECKIN_TARGET_FILL}%)`,
        ),
        lastEvent: { type: 'checkin-complete', refId: target.id, at: now },
      };
    }),

  submitReport: ({ category, kemantren, locationLabel, note, anonymous, reporterLabel }) =>
    set((state) => {
      const area = kemantrenCentroid(kemantren);
      const normalizedCategory: ReportCategory =
        category === 'pembuangan_liar' || category === 'pembuangan-liar'
          ? 'pembuangan_liar'
          : 'tumpukan';
      const report: ResidentReport = {
        id: `rep-${state.reports.length + 1}`,
        category: normalizedCategory,
        kemantren: area.name,
        locationLabel: locationLabel || area.name,
        lat: area.lat,
        lng: area.lng,
        note,
        anonymous,
        reporterLabel: anonymous ? 'Anonim' : reporterLabel || 'Warga',
        status: 'diterima',
        createdAtMin: state.clock.simMinutes,
        createdAt: formatSimTime(state.clock.simMinutes),
      };
      return {
        reports: [report, ...state.reports],
        auditLog: appendAudit(
          state.auditLog,
          state.clock.simMinutes,
          anonymous ? 'warga-anonim' : 'warga',
          'report.submit',
          `${normalizedCategory} di ${area.name}`,
        ),
        lastEvent: { type: 'report', refId: report.id, at: state.clock.simMinutes },
      };
    }),

  advanceReport: (reportId) =>
    set((state) => {
      const report = state.reports.find((candidate) => candidate.id === reportId);
      if (!report || report.status === 'selesai') return state;
      const nextStatus: ReportStatus = report.status === 'diterima' ? 'ditugaskan' : 'selesai';
      return {
        reports: state.reports.map((candidate) =>
          candidate.id === reportId ? { ...candidate, status: nextStatus } : candidate,
        ),
        auditLog: appendAudit(
          state.auditLog,
          state.clock.simMinutes,
          'operator',
          'report.advance',
          `${reportId} -> ${nextStatus}`,
        ),
        lastEvent: { type: 'report-advance', refId: reportId, at: state.clock.simMinutes },
      };
    }),

  markNotificationRead: (notificationId) =>
    set((state) => {
      const notification = state.notifications.find(
        (candidate) => candidate.id === notificationId,
      );
      if (!notification || notification.read) return state;
      return {
        notifications: state.notifications.map((candidate) =>
          candidate.id === notificationId ? { ...candidate, read: true } : candidate,
        ),
        auditLog: appendAudit(
          state.auditLog,
          state.clock.simMinutes,
          'petugas',
          'notification.read',
          `${notificationId} dibaca`,
        ),
        lastEvent: {
          type: 'notification-read',
          refId: notification.refId ?? notificationId,
          at: state.clock.simMinutes,
        },
      };
    }),

  setSensorOffline: (pointId, offline) =>
    set((state) => {
      const points = state.points.map((pt) => {
        if (pt.id !== pointId) return pt;
        const online = !offline;
        const source: PointSource = offline ? 'estimate' : 'sensor';
        return {
          ...pt,
          online,
          source,
          status: derivePointStatus(pt.fillPct, online),
          lastHeartbeatMin: online ? state.clock.simMinutes : pt.lastHeartbeatMin,
        };
      });

      return {
        points,
        auditLog: appendAudit(
          state.auditLog,
          state.clock.simMinutes,
          state.role,
          offline ? 'sensor.offline' : 'sensor.restore',
          `${pointId} -> ${offline ? 'offline (estimasi)' : 'online (sensor)'}`,
        ),
        lastEvent: {
          type: offline ? 'sensor-offline' : 'sensor-restore',
          refId: pointId,
          at: state.clock.simMinutes,
        },
      };
    }),

  setRole: (role) =>
    set((state) => ({
      role,
      auditLog: appendAudit(
        state.auditLog,
        state.clock.simMinutes,
        role,
        'auth.role',
        `Beralih peran ke ${role}`,
      ),
      lastEvent: { type: 'role', refId: role, at: state.clock.simMinutes },
    })),

  resetSim: (override) => set(() => createInitialSimState(override)),
}));

/** Helpers intended for selectors and UI labels. */
export { reportName, CHECKIN_TARGET_FILL };
