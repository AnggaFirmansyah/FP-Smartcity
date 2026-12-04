import { beforeEach, describe, expect, it } from 'vitest';
import { KEMANTREN_INFO } from '../../data/kemantren';
import { derivePointStatus, reportDisplayName, useSimStore } from '../store';

describe('derivePointStatus', () => {
  it('derives ok, warn, crit, and offline thresholds', () => {
    expect(derivePointStatus(69, true)).toBe('ok');
    expect(derivePointStatus(70, true)).toBe('warn');
    expect(derivePointStatus(84, true)).toBe('warn');
    expect(derivePointStatus(85, true)).toBe('crit');
    expect(derivePointStatus(95, false)).toBe('offline');
  });
});

describe('alert hysteresis', () => {
  beforeEach(() => {
    useSimStore.getState().resetSim();
  });

  it('fires once on >= 85% crossing and re-arms only below 80%', () => {
    const store = useSimStore.getState();

    store.triggerFill('tps3r-1', 85);
    expect(useSimStore.getState().alerts).toHaveLength(1);
    expect(useSimStore.getState().kpi.alertCount).toBe(1);

    // Staying >= 80% must not re-arm
    store.triggerFill('tps3r-1', 82);
    store.triggerFill('tps3r-1', 90);
    expect(useSimStore.getState().alerts).toHaveLength(1);

    // Dropping below 80% re-arms
    store.triggerFill('tps3r-1', 79);
    store.triggerFill('tps3r-1', 86);
    expect(useSimStore.getState().alerts).toHaveLength(2);
    expect(useSimStore.getState().kpi.alertCount).toBe(2);
  });

  it('appends audit log entries on actions and switches offline source to estimate', () => {
    const store = useSimStore.getState();
    store.setSensorOffline('tps3r-2', true);

    const pt = useSimStore.getState().points.find((p) => p.id === 'tps3r-2')!;
    expect(pt.status).toBe('offline');
    expect(pt.source).toBe('estimate');
    expect(useSimStore.getState().auditLog[0].action).toBe('sensor.offline');
  });
});

describe('Phase 2 task and notification flow', () => {
  beforeEach(() => {
    useSimStore.getState().resetSim();
  });

  it('creates exactly one alert, task, and notification per threshold crossing', () => {
    const store = useSimStore.getState();
    store.triggerFill('tps3r-1', 90);

    let state = useSimStore.getState();
    expect(state.alerts).toHaveLength(1);
    expect(state.tasks).toHaveLength(1);
    expect(state.notifications).toHaveLength(1);
    expect(state.tasks[0].status).toBe('baru');
    expect(state.tasks[0].truckId).toMatch(/^armada-/);
    expect(state.notifications[0].audience).toBe('petugas');
    expect(state.notifications[0].read).toBe(false);
    expect(state.auditLog[0].action).toBe('point.fill');
    expect(state.lastEvent?.type).toBe('alert');

    store.triggerFill('tps3r-1', 92);
    state = useSimStore.getState();
    expect(state.alerts).toHaveLength(1);
    expect(state.tasks).toHaveLength(1);
    expect(state.notifications).toHaveLength(1);
  });

  it('accepts a task, starts the eased check-in, then returns the point to ok', () => {
    const store = useSimStore.getState();
    store.triggerFill('tps3r-1', 90);
    const taskId = useSimStore.getState().tasks[0].id;

    store.acceptTask(taskId);
    let state = useSimStore.getState();
    expect(state.tasks[0].status).toBe('diterima');
    expect(state.trucks.find((truck) => truck.id === state.tasks[0].truckId)?.state).toBe(
      'enroute',
    );

    store.checkIn(taskId);
    state = useSimStore.getState();
    expect(state.tasks[0].status).toBe('selesai');
    expect(state.points.find((point) => point.id === 'tps3r-1')?.targetFill).toBe(15);
    expect(state.trucks.find((truck) => truck.id === state.tasks[0].truckId)?.state).toBe(
      'atPoint',
    );

    store.tick();
    store.tick();
    state = useSimStore.getState();
    expect(state.points.find((point) => point.id === 'tps3r-1')?.fillPct).toBeGreaterThan(15);

    store.tick();
    state = useSimStore.getState();
    const point = state.points.find((candidate) => candidate.id === 'tps3r-1')!;
    expect(point.fillPct).toBe(15);
    expect(point.status).toBe('ok');
    expect(state.alerts[0].resolvedAtMin).not.toBeNull();
    expect(state.trucks.find((truck) => truck.id === state.tasks[0].truckId)?.state).toBe('idle');
    expect(state.auditLog[0].action).toBe('officer.complete');
  });

  it('places anonymous reports at the kemantren centroid and masks identity by role', () => {
    useSimStore.getState().submitReport({
      category: 'pembuangan_liar',
      kemantren: 'Gondokusuman',
      anonymous: true,
    });
    const report = useSimStore.getState().reports[0];
    const centroid = KEMANTREN_INFO.find((info) => info.name === 'Gondokusuman')!.centroid;
    expect(report.kemantren).toBe('Gondokusuman');
    expect(report.category).toBe('pembuangan_liar');
    expect(report.lat).toBeCloseTo(centroid[0], 4);
    expect(report.lng).toBeCloseTo(centroid[1], 4);
    expect(reportDisplayName(report, 'dlh-kota')).toBe('Anonim (admin)');
    expect(reportDisplayName(report, 'warga')).toBe('Anonim');
    expect(useSimStore.getState().lastEvent?.type).toBe('report');
  });
});
