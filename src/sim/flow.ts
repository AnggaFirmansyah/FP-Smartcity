import { KEMANTREN_BBOX, KEMANTREN_INFO } from '../data/kemantren';
import { INITIAL_MONITORING_POINTS, type MonitoringPointSeed } from '../data/points';

export type LatLngTuple = [number, number];
export type EdgeId = 'itf' | 'psel';

export interface EdgeMeta {
  id: EdgeId;
  name: string;
  shortName: string;
  direction: string;
  /** Anchor on the city bounding box edge; the overlay chip covers it. */
  anchor: LatLngTuple;
}

const CENTER_LAT = (KEMANTREN_BBOX.minLat + KEMANTREN_BBOX.maxLat) / 2;
const CENTER_LNG = (KEMANTREN_BBOX.minLng + KEMANTREN_BBOX.maxLng) / 2;

export const EDGE_META: Record<EdgeId, EdgeMeta> = {
  itf: {
    id: 'itf',
    name: 'ITF Bawuran',
    shortName: 'ITF Bawuran',
    direction: 'arah selatan',
    anchor: [KEMANTREN_BBOX.minLat, CENTER_LNG],
  },
  psel: {
    id: 'psel',
    name: 'PSEL Piyungan',
    shortName: 'PSEL Piyungan',
    direction: 'arah timur',
    anchor: [CENTER_LAT, KEMANTREN_BBOX.maxLng],
  },
};

const CITY_CENTER: LatLngTuple = [CENTER_LAT, CENTER_LNG];

function degreesDistance(a: LatLngTuple, b: LatLngTuple): number {
  const dLat = a[0] - b[0];
  const dLng = (a[1] - b[1]) * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

export function nearestPointTo(centroid: LatLngTuple): MonitoringPointSeed {
  return INITIAL_MONITORING_POINTS.reduce((best, point) => {
    const candidate: LatLngTuple = [point.lat, point.lng];
    const bestLatLng: LatLngTuple = [best.lat, best.lng];
    return degreesDistance(centroid, candidate) < degreesDistance(centroid, bestLatLng)
      ? point
      : best;
  });
}

export function nearestEdgeTo(latlng: LatLngTuple): EdgeId {
  return degreesDistance(latlng, EDGE_META.itf.anchor) <=
    degreesDistance(latlng, EDGE_META.psel.anchor)
    ? 'itf'
    : 'psel';
}

/** Sample a gentle quadratic curve in [lat, lng] space. */
export function curvePath(start: LatLngTuple, end: LatLngTuple, samples = 28): LatLngTuple[] {
  const midLat = (start[0] + end[0]) / 2;
  const midLng = (start[1] + end[1]) / 2;
  const dLat = end[0] - start[0];
  const dLng = end[1] - start[1];
  const length = Math.hypot(dLat, dLng);

  if (length < 1e-9) return [start, end];

  const perpLat = -dLng / length;
  const perpLng = dLat / length;
  const outwardLat = midLat - CITY_CENTER[0];
  const outwardLng = midLng - CITY_CENTER[1];
  const sign = perpLat * outwardLat + perpLng * outwardLng >= 0 ? 1 : -1;
  const bend = length * 0.2 * sign;
  const controlLat = midLat + perpLat * bend;
  const controlLng = midLng + perpLng * bend;

  const points: LatLngTuple[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const inv = 1 - t;
    points.push([
      inv * inv * start[0] + 2 * inv * t * controlLat + t * t * end[0],
      inv * inv * start[1] + 2 * inv * t * controlLng + t * t * end[1],
    ]);
  }
  return points;
}

export function samplePath(path: LatLngTuple[], t: number): LatLngTuple {
  if (path.length === 0) return CITY_CENTER;
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (path.length - 1);
  const index = Math.min(path.length - 2, Math.floor(scaled));
  const fraction = scaled - index;
  const from = path[index];
  const to = path[index + 1] ?? path[index];
  return [
    from[0] + (to[0] - from[0]) * fraction,
    from[1] + (to[1] - from[1]) * fraction,
  ];
}

export function bearingAlong(path: LatLngTuple[], t: number): number {
  const before = samplePath(path, Math.max(0, t - 0.015));
  const after = samplePath(path, Math.min(1, t + 0.015));
  const dLat = after[0] - before[0];
  const dLng = after[1] - before[1];
  return (Math.atan2(dLng, dLat) * 180) / Math.PI;
}

export interface InboundFlow {
  kemantrenName: string;
  pointId: string;
  positions: LatLngTuple[];
}

export interface OutboundFlow {
  pointId: string;
  edgeId: EdgeId;
  positions: LatLngTuple[];
}

export const INBOUND_FLOWS: InboundFlow[] = KEMANTREN_INFO.map((info) => {
  const point = nearestPointTo(info.centroid);
  return {
    kemantrenName: info.name,
    pointId: point.id,
    positions: [info.centroid, [point.lat, point.lng]],
  };
});

export const OUTBOUND_FLOWS: OutboundFlow[] = INITIAL_MONITORING_POINTS.map((point) => {
  const start: LatLngTuple = [point.lat, point.lng];
  const edgeId = nearestEdgeTo(start);
  return {
    pointId: point.id,
    edgeId,
    positions: curvePath(start, EDGE_META[edgeId].anchor),
  };
});

export interface TruckRoute {
  truckId: string;
  pointId: string;
  edgeId: EdgeId;
  path: LatLngTuple[];
}

function buildTruckRoute(truckId: string, pointId: string): TruckRoute {
  const point = INITIAL_MONITORING_POINTS.find((candidate) => candidate.id === pointId);
  if (!point) {
    throw new Error(`Unknown truck origin point: ${pointId}`);
  }
  const start: LatLngTuple = [point.lat, point.lng];
  const edgeId = nearestEdgeTo(start);
  return {
    truckId,
    pointId,
    edgeId,
    path: curvePath(start, EDGE_META[edgeId].anchor),
  };
}

export const TRUCK_ROUTES: Record<string, TruckRoute> = {
  'armada-1': buildTruckRoute('armada-1', 'depo-utama'),
  'armada-2': buildTruckRoute('armada-2', 'tps3r-2'),
  'armada-3': buildTruckRoute('armada-3', 'tps3r-3'),
};
