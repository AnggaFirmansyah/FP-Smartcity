/**
 * Illustrative baseline metrics (not real measurements). Always label "Data ilustrasi" in UI.
 */

export const ILLUSTRATIVE_KPI_BASELINE = {
  uptimePct: 99.4,
  latencyMinutes: 4,
} as const;

export const ILLUSTRATIVE_TRUCK_SEEDS = [
  // Fallback seed position only; the initial state and each tick derive the
  // truck pose from the same point->edge route drawn on the map.
  { id: 'armada-1', label: 'T01', lat: -7.8014, lng: 110.3647 },
  { id: 'armada-2', label: 'T02', lat: -7.8145, lng: 110.3822 },
  { id: 'armada-3', label: 'T03', lat: -7.7955, lng: 110.391 },
] as const;

export const ILLUSTRATIVE_GEROBAG_SEEDS = [
  { id: 'gerobag-1', label: 'G01', state: 'idle' as const, assignedPointId: 'depo-utama' },
  { id: 'gerobag-2', label: 'G02', state: 'idle' as const, assignedPointId: null },
] as const;
