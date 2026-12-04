export type WdmAlternativeId = 'A' | 'B' | 'C';

export type WdmCriterionId =
  | 'interoperabilitas'
  | 'reliabilitas'
  | 'biaya'
  | 'kemudahan'
  | 'skalabilitas';

export interface WdmCriterion {
  id: WdmCriterionId;
  label: string;
}

export const WDM_CRITERIA: readonly WdmCriterion[] = [
  { id: 'interoperabilitas', label: 'Interoperabilitas' },
  { id: 'reliabilitas', label: 'Reliabilitas' },
  { id: 'biaya', label: 'Biaya' },
  { id: 'kemudahan', label: 'Kemudahan implementasi' },
  { id: 'skalabilitas', label: 'Skalabilitas' },
] as const;

export const WDM_ALTERNATIVES: Record<WdmAlternativeId, { id: WdmAlternativeId; name: string }> = {
  A: { id: 'A', name: 'Sensor IoT penuh' },
  B: { id: 'B', name: 'SmartWaste Hybrid' },
  C: { id: 'C', name: 'Pelaporan digital partisipatif' },
};

export type WdmWeights = Record<WdmCriterionId, number>;

/** Proposal matrix scores (BRIEF.md section 2). */
export const WDM_SCORES: Record<WdmCriterionId, Record<WdmAlternativeId, number>> = {
  interoperabilitas: { A: 4, B: 5, C: 4 },
  reliabilitas: { A: 5, B: 4, C: 2 },
  biaya: { A: 2, B: 3, C: 5 },
  kemudahan: { A: 1, B: 3, C: 5 },
  skalabilitas: { A: 3, B: 4, C: 5 },
};

export interface WdmPreset {
  id: 'proposal' | 'reliabilitas' | 'biaya';
  label: string;
  weights: WdmWeights;
}

export const WDM_PRESETS: readonly WdmPreset[] = [
  {
    id: 'proposal',
    label: 'Bobot proposal',
    weights: {
      interoperabilitas: 0.42,
      reliabilitas: 0.26,
      biaya: 0.16,
      kemudahan: 0.1,
      skalabilitas: 0.06,
    },
  },
  {
    id: 'reliabilitas',
    label: 'Fokus reliabilitas',
    weights: {
      interoperabilitas: 0.2,
      reliabilitas: 0.5,
      biaya: 0.1,
      kemudahan: 0.1,
      skalabilitas: 0.1,
    },
  },
  {
    id: 'biaya',
    label: 'Fokus biaya',
    weights: {
      interoperabilitas: 0.1,
      reliabilitas: 0.1,
      biaya: 0.6,
      kemudahan: 0.1,
      skalabilitas: 0.1,
    },
  },
] as const;

export function normalizeWeights(weights: WdmWeights): WdmWeights {
  const total = Object.values(weights).reduce((sum, v) => sum + Math.max(0, v), 0);
  if (total <= 0) return WDM_PRESETS[0].weights;
  return {
    interoperabilitas: Math.max(0, weights.interoperabilitas) / total,
    reliabilitas: Math.max(0, weights.reliabilitas) / total,
    biaya: Math.max(0, weights.biaya) / total,
    kemudahan: Math.max(0, weights.kemudahan) / total,
    skalabilitas: Math.max(0, weights.skalabilitas) / total,
  };
}

export interface WdmResult {
  id: WdmAlternativeId;
  name: string;
  score: number;
}

export function computeWdmResults(weights: WdmWeights): WdmResult[] {
  const w = normalizeWeights(weights);
  return (['A', 'B', 'C'] as const)
    .map((id) => {
      const score = WDM_CRITERIA.reduce(
        (sum, criterion) => sum + w[criterion.id] * WDM_SCORES[criterion.id][id],
        0,
      );
      return {
        id,
        name: WDM_ALTERNATIVES[id].name,
        score: Math.round(score * 100) / 100,
      };
    })
    .sort((a, b) => b.score - a.score);
}
