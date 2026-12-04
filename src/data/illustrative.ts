/**
 * Illustrative baseline metrics (not real measurements). Always label "Data ilustrasi" in UI.
 */

export const ILLUSTRATIVE_KPI_BASELINE = {
  uptimePct: 99.4,
  latencyMinutes: 4,
} as const;

export const ILLUSTRATIVE_TRUCK_SEEDS = [
  { id: 'armada-1', label: 'Truk 01', lat: -7.835, lng: 110.392 },
  { id: 'armada-2', label: 'Truk 02', lat: -7.848, lng: 110.415 },
  { id: 'armada-3', label: 'Truk 03', lat: -7.842, lng: 110.436 },
] as const;
