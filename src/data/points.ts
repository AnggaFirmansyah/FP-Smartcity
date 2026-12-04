export type PointType = 'depo' | 'tps3r' | 'processing';
export type PointSource = 'sensor' | 'manual' | 'estimate';

export interface MonitoringPointSeed {
  id: string;
  name: string;
  type: PointType;
  lat: number;
  lng: number;
  fillPct: number;
  online: boolean;
  source: PointSource;
  hasSensor: boolean;
}

/**
 * Illustrative monitoring & processing points (names and coordinates are approximate/illustrative).
 */
export const INITIAL_MONITORING_POINTS: readonly MonitoringPointSeed[] = [
  {
    id: 'depo-utama',
    name: 'Depo Utama',
    type: 'depo',
    lat: -7.8014,
    lng: 110.3647,
    fillPct: 62,
    online: true,
    source: 'sensor',
    hasSensor: true,
  },
  {
    id: 'tps3r-1',
    name: 'TPS3R 1',
    type: 'tps3r',
    lat: -7.7862,
    lng: 110.3541,
    fillPct: 60,
    online: true,
    source: 'sensor',
    hasSensor: true,
  },
  {
    id: 'tps3r-2',
    name: 'TPS3R 2',
    type: 'tps3r',
    lat: -7.8145,
    lng: 110.3822,
    fillPct: 54,
    online: true,
    source: 'sensor',
    hasSensor: true,
  },
  {
    id: 'tps3r-3',
    name: 'TPS3R 3',
    type: 'tps3r',
    lat: -7.7955,
    lng: 110.391,
    fillPct: 74,
    online: true,
    source: 'sensor',
    hasSensor: true,
  },
] as const;

export const PROCESSING_SITES = [
  {
    id: 'itf-bawuran',
    name: 'ITF Bawuran (Bantul)',
    lat: -7.878,
    lng: 110.422,
  },
  {
    id: 'psel-piyungan',
    name: 'PSEL Piyungan',
    lat: -7.869,
    lng: 110.459,
  },
] as const;
