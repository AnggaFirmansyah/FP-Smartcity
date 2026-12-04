import kemantrenRaw from './kemantren.geojson?raw';

type Position = GeoJSON.Position;
type Ring = Position[];

interface KemantrenProperties {
  name: string;
  kode?: string;
  source?: string;
}

export interface KemantrenFeature
  extends GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon, KemantrenProperties> {
  properties: KemantrenProperties;
}

export interface KemantrenCollection
  extends GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon, KemantrenProperties> {
  schematic: boolean;
  source?: {
    repo: string;
    file: string;
    license: string;
    licenseUrl: string;
    note?: string;
  };
}

export interface KemantrenInfo {
  name: string;
  /** Leaflet order: [lat, lng]. */
  centroid: [number, number];
  /** Approximate projected size, used to prioritise labels. */
  areaDeg2: number;
  feature: KemantrenFeature;
}

export const KEMANTREN_GEO = JSON.parse(kemantrenRaw) as KemantrenCollection;

export const KEMANTREN_SCHEMATIC = KEMANTREN_GEO.schematic !== false;

function openRing(ring: Ring): Ring {
  if (ring.length < 2) return ring;
  const first = ring[0];
  const last = ring[ring.length - 1];
  return first[0] === last[0] && first[1] === last[1] ? ring.slice(0, -1) : ring;
}

/** Signed area in squared degrees; absolute value is enough for sizing. */
function ringArea(ring: Ring): number {
  const points = openRing(ring);
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum / 2);
}

function ringCentroid(ring: Ring): Position {
  const points = openRing(ring);
  let twiceArea = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    const cross = x1 * y2 - x2 * y1;
    twiceArea += cross;
    x += (x1 + x2) * cross;
    y += (y1 + y2) * cross;
  }

  if (Math.abs(twiceArea) < 1e-12) {
    const avg = points.reduce<Position>(
      (acc, point) => [acc[0] + point[0] / points.length, acc[1] + point[1] / points.length],
      [0, 0],
    );
    return avg;
  }

  const factor = 1 / (3 * twiceArea);
  return [x * factor, y * factor];
}

function largestRing(geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon): Ring {
  if (geometry.type === 'Polygon') return geometry.coordinates[0] ?? [];
  let best: Ring = [];
  let bestArea = -1;
  for (const polygon of geometry.coordinates) {
    const ring = polygon[0] ?? [];
    const area = ringArea(ring);
    if (area > bestArea) {
      bestArea = area;
      best = ring;
    }
  }
  return best;
}

function geometryRings(geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon): Ring[] {
  if (geometry.type === 'Polygon') return geometry.coordinates;
  return geometry.coordinates.flatMap((polygon) => polygon);
}

export const KEMANTREN_INFO: KemantrenInfo[] = KEMANTREN_GEO.features
  .map((feature) => {
    const ring = largestRing(feature.geometry);
    const centroid = ringCentroid(ring);
    return {
      name: feature.properties.name,
      centroid: [centroid[1], centroid[0]] as [number, number],
      areaDeg2: ringArea(ring),
      feature,
    };
  })
  .sort((a, b) => b.areaDeg2 - a.areaDeg2);

export const KEMANTREN_BBOX = (() => {
  let minLng = Number.POSITIVE_INFINITY;
  let minLat = Number.POSITIVE_INFINITY;
  let maxLng = Number.NEGATIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;

  for (const feature of KEMANTREN_GEO.features) {
    for (const ring of geometryRings(feature.geometry)) {
      for (const [lng, lat] of ring) {
        minLng = Math.min(minLng, lng);
        maxLng = Math.max(maxLng, lng);
        minLat = Math.min(minLat, lat);
        maxLat = Math.max(maxLat, lat);
      }
    }
  }

  return { minLng, minLat, maxLng, maxLat };
})();
