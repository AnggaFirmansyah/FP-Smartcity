import { describe, expect, it } from 'vitest';
import { computeWdmResults, WDM_PRESETS } from '../wdm';

describe('WDM matrix and presets', () => {
  it('computes proposal weights: B 4.16, C 3.80, A 3.58', () => {
    const proposal = WDM_PRESETS.find((p) => p.id === 'proposal')!;
    const results = computeWdmResults(proposal.weights);
    const byId = Object.fromEntries(results.map((r) => [r.id, r.score]));

    expect(byId.A).toBe(3.58);
    expect(byId.B).toBe(4.16);
    expect(byId.C).toBe(3.8);
    expect(results[0].id).toBe('B');
  });

  it('computes Fokus reliabilitas: B 4.00, A 3.90, C 3.30', () => {
    const preset = WDM_PRESETS.find((p) => p.id === 'reliabilitas')!;
    const results = computeWdmResults(preset.weights);
    const byId = Object.fromEntries(results.map((r) => [r.id, r.score]));

    expect(byId.B).toBe(4.0);
    expect(byId.A).toBe(3.9);
    expect(byId.C).toBe(3.3);
    expect(results[0].id).toBe('B');
  });

  it('computes Fokus biaya: C 4.60, B 3.40, A 2.50', () => {
    const preset = WDM_PRESETS.find((p) => p.id === 'biaya')!;
    const results = computeWdmResults(preset.weights);
    const byId = Object.fromEntries(results.map((r) => [r.id, r.score]));

    expect(byId.C).toBe(4.6);
    expect(byId.B).toBe(3.4);
    expect(byId.A).toBe(2.5);
    expect(results[0].id).toBe('C');
  });
});
