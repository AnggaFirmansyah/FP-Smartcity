import { create } from 'zustand';
import { DESIGN_TARGETS } from '../data/facts';
import { ILLUSTRATIVE_KPI_BASELINE, ILLUSTRATIVE_TRUCK_SEEDS } from '../data/illustrative';
import {
  INITIAL_MONITORING_POINTS,
  type PointSource,
  type PointType,
} from '../data/points';
import { advanceClock, INITIAL_CLOCK, type SimClock } from './clock';

export type PointStatus = 'ok' | 'warn' | 'crit' | 'offline';
export type TruckActivity = 'idle' | 'enroute' | 'atPoint';
export type ReportStatus = 'diterima' | 'ditugaskan' | 'selesai';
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
}

export interface TruckState {
  id: string;
  label: string;
  lat: number;
  lng: number;
  state: TruckActivity;
  assignedPointId: string | null;
}

export interface SimAlert {
  id: string;
  pointId: string;
  message: string;
  createdAtMin: number;
}

export interface OfficerTask {
  id: string;
  pointId: string;
  title: string;
  accepted: boolean;
  completed: boolean;
}

export interface ResidentReport {
  id: string;
  category: 'tumpukan' | 'pembuangan-liar';
  locationLabel: string;
  anonymous: boolean;
  reporterLabel: string;
  status: ReportStatus;
  createdAtMin: number;
}

export interface AuditEntry {
  id: string;
  timeMin: number;
  actor: string;
  action: string;
  detail: string;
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
  alerts: SimAlert[];
  tasks: OfficerTask[];
  reports: ResidentReport[];
  auditLog: AuditEntry[];
  role: UserRole;
  kpi: SimKpi;
}

export interface SimActions {
  tick: (deltaMinutes?: number) => void;
  setClockRunning: (running: boolean) => void;
  setClockSpeed: (speed: number) => void;
  triggerFill: (pointId: string, fillPct: number, source?: PointSource) => void;
  checkIn: (pointId: string, truckId?: string) => void;
  submitReport: (input: {
    category: 'tumpukan' | 'pembuangan-liar';
    locationLabel: string;
    anonymous: boolean;
    reporterLabel?: string;
  }) => void;
  setSensorOffline: (pointId: string, offline: boolean) => void;
  setRole: (role: UserRole) => void;
  resetSim: (override?: Partial<SimState>) => void;
}

export type SimStore = SimState & SimActions;

const EARLY_WARNING_PCT = DESIGN_TARGETS.earlyWarningPct; // 85
const REARM_BELOW_PCT = 80;

export function derivePointStatus(fillPct: number, online: boolean): PointStatus {
  if (!online) return 'offline';
  if (fillPct >= EARLY_WARNING_PCT) return 'crit';
  if (fillPct >= 70) return 'warn';
  return 'ok';
}

function clampFill(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function createInitialSimState(override?: Partial<SimState>): SimState {
  const clock = override?.clock ?? { ...INITIAL_CLOCK };
  const points: MonitoringPoint[] = INITIAL_MONITORING_POINTS.map((seed) => {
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
    };
  });

  const trucks: TruckState[] = ILLUSTRATIVE_TRUCK_SEEDS.map((t) => ({
    ...t,
    state: 'idle',
    assignedPointId: null,
  }));

  return {
    clock,
    points,
    trucks,
    alerts: [],
    tasks: [],
    reports: [],
    auditLog: [],
    role: 'dlh-kota',
    kpi: {
      uptimePct: ILLUSTRATIVE_KPI_BASELINE.uptimePct,
      latencyMinutes: ILLUSTRATIVE_KPI_BASELINE.latencyMinutes,
      alertCount: 0,
    },
    ...override,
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

export const useSimStore = create<SimStore>((set) => ({
  ...createInitialSimState(),

  tick: (deltaMinutes = 1) =>
    set((state) => {
      const nextClock = advanceClock(state.clock, deltaMinutes);
      const t = (nextClock.simMinutes % 60) / 60;
      const trucks = state.trucks.map((truck, idx) => {
        if (truck.state === 'atPoint') return truck;
        const origin = state.points[idx % state.points.length];
        const dest =
          idx % 2 === 0
            ? { lat: -7.878, lng: 110.422 } // ITF Bawuran
            : { lat: -7.869, lng: 110.459 }; // PSEL Piyungan
        const phase = (t + idx * 0.33) % 1;
        const pingPong = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
        return {
          ...truck,
          state: 'enroute' as const,
          lat: Number((origin.lat + (dest.lat - origin.lat) * pingPong).toFixed(5)),
          lng: Number((origin.lng + (dest.lng - origin.lng) * pingPong).toFixed(5)),
        };
      });
      return {
        clock: nextClock,
        trucks,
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
    })),

  triggerFill: (pointId, fillPct, source) =>
    set((state) => {
      const nextFill = clampFill(fillPct);
      let newAlerts = state.alerts;
      let newTasks = state.tasks;
      let alertDelta = 0;

      const points = state.points.map((pt) => {
        if (pt.id !== pointId) return pt;
        const nextSource = source ?? pt.source;
        const nextStatus = derivePointStatus(nextFill, pt.online);
        let nextArmed = pt.alertArmed;

        if (pt.online && nextFill >= EARLY_WARNING_PCT && pt.alertArmed) {
          nextArmed = false;
          alertDelta = 1;
          const message = `Peringatan dini: ${pt.name} mencapai ${nextFill}%`;
          newAlerts = [
            {
              id: `alert-${state.alerts.length + 1}`,
              pointId: pt.id,
              message,
              createdAtMin: state.clock.simMinutes,
            },
            ...newAlerts,
          ];
          newTasks = [
            {
              id: `task-${state.tasks.length + 1}`,
              pointId: pt.id,
              title: `Angkut ${pt.name}`,
              accepted: false,
              completed: false,
            },
            ...newTasks,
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
        kpi: {
          ...state.kpi,
          alertCount: state.kpi.alertCount + alertDelta,
        },
        auditLog: appendAudit(
          state.auditLog,
          state.clock.simMinutes,
          state.role,
          'point.fill',
          `${pointId} -> ${nextFill}%`,
        ),
      };
    }),

  checkIn: (pointId, truckId) =>
    set((state) => {
      const target = state.points.find((p) => p.id === pointId);
      if (!target) return state;

      const clearedFill = 15;
      const points = state.points.map((pt) =>
        pt.id === pointId
          ? {
              ...pt,
              fillPct: clearedFill,
              status: derivePointStatus(clearedFill, pt.online),
              alertArmed: true,
              lastHeartbeatMin: state.clock.simMinutes,
            }
          : pt,
      );

      const trucks = state.trucks.map((t) =>
        truckId && t.id === truckId
          ? {
              ...t,
              lat: target.lat,
              lng: target.lng,
              state: 'atPoint' as const,
              assignedPointId: pointId,
            }
          : t,
      );

      const tasks = state.tasks.map((task) =>
        task.pointId === pointId && !task.completed
          ? { ...task, accepted: true, completed: true }
          : task,
      );

      return {
        points,
        trucks,
        tasks,
        auditLog: appendAudit(
          state.auditLog,
          state.clock.simMinutes,
          'petugas',
          'officer.checkin',
          `Check-in lokasi ${target.name} (${clearedFill}%)`,
        ),
      };
    }),

  submitReport: ({ category, locationLabel, anonymous, reporterLabel }) =>
    set((state) => {
      const report: ResidentReport = {
        id: `rep-${state.reports.length + 1}`,
        category,
        locationLabel,
        anonymous,
        reporterLabel: anonymous ? 'Anonim' : reporterLabel || 'Warga',
        status: 'diterima',
        createdAtMin: state.clock.simMinutes,
      };
      return {
        reports: [report, ...state.reports],
        auditLog: appendAudit(
          state.auditLog,
          state.clock.simMinutes,
          anonymous ? 'warga-anonim' : 'warga',
          'report.submit',
          `${category} di ${locationLabel}`,
        ),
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
    })),

  resetSim: (override) => set(() => createInitialSimState(override)),
}));
