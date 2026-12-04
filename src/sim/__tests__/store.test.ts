import { beforeEach, describe, expect, it } from 'vitest';
import { derivePointStatus, useSimStore } from '../store';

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
