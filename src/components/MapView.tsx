import L from 'leaflet';
import { ArrowDown, ArrowRight, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import {
  CircleMarker,
  GeoJSON,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import type { Theme } from '../app/theme';
import {
  KEMANTREN_BBOX,
  KEMANTREN_GEO,
  KEMANTREN_INFO,
  KEMANTREN_SCHEMATIC,
} from '../data/kemantren';
import { INITIAL_MONITORING_POINTS } from '../data/points';
import { formatSimTime } from '../sim/clock';
import {
  bearingAlong,
  EDGE_META,
  INBOUND_FLOWS,
  OUTBOUND_FLOWS,
  samplePath,
  type EdgeMeta,
} from '../sim/flow';
import type { MonitoringPoint, PointStatus, ResidentReport, TruckState } from '../sim/store';
import { StatusBadge } from './StatusBadge';

export interface MapLayers {
  alur: boolean;
  armada: boolean;
  laporan: boolean;
  petaDasar: boolean;
}

interface MapViewProps {
  theme: Theme;
  points: MonitoringPoint[];
  trucks: TruckState[];
  reports: ResidentReport[];
  layers: MapLayers;
  selectedPointId: string | null;
  onSelectPoint: (id: string | null) => void;
  cleanMode: boolean;
  demoMode: boolean;
  resetViewSignal: number;
  highlightPointId?: string | null;
  highlightPointAt?: number;
  highlightReportId?: string | null;
  highlightReportAt?: number;
}

const YOGYA_CENTER: [number, number] = [-7.814, 110.388];

const STATUS_VAR: Record<PointStatus, string> = {
  ok: 'var(--ok)',
  warn: 'var(--warn)',
  crit: 'var(--crit)',
  offline: 'var(--offline)',
};

const SOURCE_LABEL: Record<MonitoringPoint['source'], string> = {
  sensor: 'Sensor LoRaWAN',
  manual: 'Input manual',
  estimate: 'Estimasi',
};

// lucide-react "Truck" glyph, inlined because Leaflet divIcons take HTML strings.
const TRUCK_GLYPH = `
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
    <path d="M15 18H9" />
    <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
    <circle cx="17" cy="18" r="2" />
    <circle cx="7" cy="18" r="2" />
  </svg>
`;

function createTruckIcon(label: string): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [52, 24],
    iconAnchor: [26, 12],
    html: `<div class="truck-map-chip">${TRUCK_GLYPH}<span>${label}</span></div>`,
  });
}

function createPointLabelIcon(name: string, fillPct: number, status: PointStatus): L.DivIcon {
  const color = STATUS_VAR[status];
  return L.divIcon({
    className: '',
    iconSize: [110, 22],
    iconAnchor: [55, 30],
    html: `<div style="display:inline-flex;align-items:center;gap:5px;padding:1px 6px;border-radius:6px;background:var(--surface);border:1px solid ${color};color:var(--text);font-size:11px;font-weight:600;white-space:nowrap;"><span>${name}</span><span style="color:${color};font-variant-numeric:tabular-nums;">${fillPct}%</span></div>`,
  });
}

function createKemantrenLabelIcon(name: string): L.DivIcon {
  const width = Math.round(name.length * 5.4 + 8);
  return L.divIcon({
    className: 'kemantren-label-icon',
    iconSize: [width, 14],
    iconAnchor: [width / 2, 7],
    html: `<span class="kemantren-map-label">${name}</span>`,
  });
}

function createArrowIcon(bearing: number): L.DivIcon {
  return L.divIcon({
    className: 'flow-arrow-icon',
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    html: `<span style="display:inline-block;transform:rotate(${bearing.toFixed(1)}deg);">
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
        <path d="M6 1.2 10.4 9.6 6 7.8 1.6 9.6Z" fill="var(--accent)" />
      </svg>
    </span>`,
  });
}

function boxesOverlap(
  a: { x1: number; y1: number; x2: number; y2: number },
  b: { x1: number; y1: number; x2: number; y2: number },
): boolean {
  return !(a.x2 < b.x1 || a.x1 > b.x2 || a.y2 < b.y1 || a.y1 > b.y2);
}

/**
 * Kemantren name labels with light collision avoidance. Larger polygons win;
 * sensor labels are reserved as obstacles so flow labels stay readable.
 */
function KemantrenLabels({
  cleanMode,
  points,
}: {
  cleanMode: boolean;
  points: MonitoringPoint[];
}) {
  const map = useMap();
  const [visibleNames, setVisibleNames] = useState<string[]>(() =>
    KEMANTREN_INFO.map((info) => info.name),
  );

  useEffect(() => {
    let frame = 0;

    const compute = () => {
      const size = map.getSize();
      if (size.x < 80 || size.y < 80) return;

      const obstacles: { x1: number; y1: number; x2: number; y2: number }[] = [];
      for (const point of points) {
        const projected = map.latLngToContainerPoint([point.lat, point.lng]);
        // Sensor labels sit just above their circle marker.
        obstacles.push({
          x1: projected.x - 60,
          y1: projected.y - 34,
          x2: projected.x + 60,
          y2: projected.y - 2,
        });
      }

      const next: string[] = [];
      const pad = cleanMode ? 4 : 2;

      for (const info of KEMANTREN_INFO) {
        const projected = map.latLngToContainerPoint(info.centroid);
        const width = info.name.length * 5.4 + 8;
        const height = 14;
        const box = {
          x1: projected.x - width / 2 - pad,
          y1: projected.y - height / 2 - pad,
          x2: projected.x + width / 2 + pad,
          y2: projected.y + height / 2 + pad,
        };

        const collides = obstacles.some((obstacle) => boxesOverlap(box, obstacle));
        if (!collides) {
          obstacles.push(box);
          next.push(info.name);
        }
      }

      setVisibleNames((previous) =>
        previous.length === next.length && previous.every((name, i) => name === next[i])
          ? previous
          : next,
      );
    };

    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(compute);
    };

    schedule();
    map.on('moveend zoomend resize', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      map.off('moveend zoomend resize', schedule);
    };
  }, [map, points, cleanMode]);

  return (
    <>
      {KEMANTREN_INFO.filter((info) => visibleNames.includes(info.name)).map((info) => (
        <Marker
          key={`kemantren-label-${info.name}`}
          position={info.centroid}
          icon={createKemantrenLabelIcon(info.name)}
          interactive={false}
          pane="overlayPane"
        />
      ))}
    </>
  );
}

function FitKemantrenBounds({ signal }: { signal: number }) {
  const map = useMap();

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      map.invalidateSize();
      const bounds = L.latLngBounds(
        [KEMANTREN_BBOX.minLat, KEMANTREN_BBOX.minLng],
        [KEMANTREN_BBOX.maxLat, KEMANTREN_BBOX.maxLng],
      );
      for (const point of INITIAL_MONITORING_POINTS) {
        bounds.extend([point.lat, point.lng]);
      }
      map.fitBounds(bounds, { padding: [24, 24], animate: false });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [map, signal]);

  return null;
}

function FlowLayers() {
  return (
    <>
      {INBOUND_FLOWS.map((flow) => (
        <Polyline
          key={`inbound-${flow.kemantrenName}`}
          positions={flow.positions}
          interactive={false}
          pathOptions={{
            color: 'var(--accent)',
            weight: 1,
            opacity: 0.24,
            dashArray: '2 5',
          }}
        />
      ))}

      {OUTBOUND_FLOWS.map((flow) => {
        const arrowT = 0.9;
        return (
          <Fragment key={`outbound-${flow.pointId}`}>
            <Polyline
              positions={flow.positions}
              interactive={false}
              pathOptions={{
                color: 'var(--accent)',
                weight: 2.2,
                opacity: 0.72,
                dashArray: '6 7',
                className: 'waste-flow-line',
              }}
            />
            <Marker
              position={samplePath(flow.positions, arrowT)}
              icon={createArrowIcon(bearingAlong(flow.positions, arrowT))}
              interactive={false}
            />
          </Fragment>
        );
      })}
    </>
  );
}

function MapApi({ onReady }: { onReady: (map: L.Map) => void }) {
  const map = useMap();
  useEffect(() => {
    onReady(map);
  }, [map, onReady]);
  return null;
}

function EdgeChip({ edge, side }: { edge: EdgeMeta; side: 'bottom' | 'right' }) {
  const Icon = side === 'bottom' ? ArrowDown : ArrowRight;
  const positionClass =
    side === 'bottom'
      ? 'bottom-2 left-1/2 -translate-x-1/2'
      : 'right-2 top-[54%] -translate-y-1/2';

  return (
    <div
      data-testid={`edge-chip-${edge.id}`}
      className={`pointer-events-none absolute z-[410] inline-flex items-center gap-2 rounded-full border border-[var(--accent)] bg-[var(--surface)]/95 px-3 py-1.5 ${positionClass}`}
    >
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--bg)]">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-[11px] font-semibold text-[var(--text)]">{edge.shortName}</span>
        <span className="text-[10px] text-[var(--text-muted)]">{edge.direction}</span>
      </span>
    </div>
  );
}

export function MapView({
  theme,
  points,
  trucks,
  reports,
  layers,
  selectedPointId,
  onSelectPoint,
  cleanMode,
  demoMode,
  resetViewSignal,
  highlightPointId = null,
  highlightPointAt = 0,
  highlightReportId = null,
  highlightReportAt = 0,
}: MapViewProps) {
  const [map, setMap] = useState<L.Map | null>(null);
  const [localResetSignal, setLocalResetSignal] = useState(0);
  const sensorPoints = points.filter((point) => point.hasSensor);

  return (
    <div
      className={`relative h-full min-h-[420px] w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)] ${
        demoMode ? 'demo-motion' : ''
      }`}
      data-testid="map-frame"
    >
      <MapContainer
        center={YOGYA_CENTER}
        zoom={13}
        scrollWheelZoom={false}
        zoomControl={false}
        zoomSnap={0.25}
        zoomDelta={0.5}
        className={`h-full w-full ${layers.petaDasar ? '' : 'map-blueprint'}`}
      >
        <MapApi onReady={setMap} />
        <FitKemantrenBounds signal={resetViewSignal + localResetSignal} />

        {layers.petaDasar && (
          <TileLayer
            key={theme}
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            className={theme === 'dark' ? 'basemap-tiles-dark' : 'basemap-tiles-light'}
          />
        )}

        <GeoJSON
          data={KEMANTREN_GEO}
          style={() => ({
            color: 'var(--accent)',
            weight: 1.25,
            opacity: 0.65,
            fillColor: 'var(--accent)',
            fillOpacity: 0.08,
          })}
          onEachFeature={(feature, layer) => {
            const name = feature.properties?.name ?? 'Kemantren';
            layer.bindTooltip(name, { sticky: true });
          }}
        />

        <KemantrenLabels cleanMode={cleanMode} points={sensorPoints} />

        {layers.alur && <FlowLayers />}

        {sensorPoints.map((pt) => {
          const color = STATUS_VAR[pt.status];
          const isSelected = pt.id === selectedPointId;
          return (
            <CircleMarker
              key={pt.id}
              center={[pt.lat, pt.lng]}
              radius={isSelected ? 13 : 10}
              pathOptions={{
                color: isSelected ? 'var(--text)' : color,
                fillColor: color,
                fillOpacity: 0.9,
                weight: isSelected ? 3 : 2,
                className: 'sensor-point-marker',
              }}
              eventHandlers={{
                click: (e) => {
                  onSelectPoint(pt.id);
                  e.target.openPopup();
                },
                mouseover: (e) => {
                  e.target.openPopup();
                },
              }}
            >
              <Popup>
                <div className="flex min-w-[190px] flex-col gap-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm text-[var(--text)]">{pt.name}</strong>
                    <StatusBadge status={pt.status} />
                  </div>
                  <div className="tabular-nums text-[var(--text)]">
                    Keterisian: <strong>{pt.fillPct}%</strong>
                  </div>
                  <div className="tabular-nums text-[var(--text-muted)]">
                    Heartbeat: {formatSimTime(pt.lastHeartbeatMin)}
                  </div>
                  <div className="text-[var(--text-muted)]">
                    Sumber: {SOURCE_LABEL[pt.source]}
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}

        {sensorPoints.map((pt) => (
          <Marker
            key={`lbl-${pt.id}`}
            position={[pt.lat, pt.lng]}
            icon={createPointLabelIcon(pt.name, pt.fillPct, pt.status)}
            interactive={false}
          />
        ))}

        {highlightPointId && (
          <CircleMarker
            key={`point-pulse-${highlightPointId}-${highlightPointAt}`}
            center={[
              sensorPoints.find((point) => point.id === highlightPointId)?.lat ??
                INITIAL_MONITORING_POINTS[0].lat,
              sensorPoints.find((point) => point.id === highlightPointId)?.lng ??
                INITIAL_MONITORING_POINTS[0].lng,
            ]}
            radius={16}
            pathOptions={{
              color: 'var(--accent)',
              fillColor: 'var(--accent)',
              fillOpacity: 0.08,
              weight: 2,
              className: 'point-sync-pulse',
            }}
            interactive={false}
          />
        )}

        {layers.armada &&
          trucks.map((truck) => (
            <Marker
              key={truck.id}
              position={[truck.lat, truck.lng]}
              icon={createTruckIcon(truck.label)}
            >
              <Tooltip direction="top" offset={[0, -10]}>
                <span className="text-xs">
                  {truck.label} ({truck.state})
                </span>
              </Tooltip>
            </Marker>
          ))}

        {layers.laporan &&
          reports.map((rep) => (
            <Fragment key={rep.id}>
              <CircleMarker
                center={[rep.lat, rep.lng]}
                radius={7}
                pathOptions={{
                  color: 'var(--warn)',
                  fillColor: 'var(--warn)',
                  fillOpacity: 0.85,
                  weight: 2,
                  className: 'report-pin',
                }}
                eventHandlers={{
                  add: (event) => event.target.getElement()?.setAttribute('data-report-id', rep.id),
                }}
              >
                <Tooltip>
                  <span className="text-xs">
                    Laporan {rep.anonymous ? 'anonim' : ''}: {rep.kemantren} ({rep.status})
                  </span>
                </Tooltip>
              </CircleMarker>
              {highlightReportId === rep.id && (
                <CircleMarker
                  key={`report-pulse-${rep.id}-${highlightReportAt}`}
                  center={[rep.lat, rep.lng]}
                  radius={16}
                  pathOptions={{
                    color: 'var(--warn)',
                    fillColor: 'var(--warn)',
                    fillOpacity: 0.08,
                    weight: 2,
                    className: 'point-sync-pulse',
                  }}
                  interactive={false}
                />
              )}
            </Fragment>
          ))}
      </MapContainer>

      {!cleanMode && (
        <div className="absolute left-3 top-3 z-[420] flex flex-col items-start gap-1.5">
          <div className="flex overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]/95">
            <button
              type="button"
              onClick={() => map?.zoomIn()}
              aria-label="Perbesar peta"
              title="Perbesar peta"
              data-testid="map-zoom-in"
              className="flex h-8 w-8 items-center justify-center text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => map?.zoomOut()}
              aria-label="Perkecil peta"
              title="Perkecil peta"
              data-testid="map-zoom-out"
              className="flex h-8 w-8 items-center justify-center border-l border-[var(--border)] text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLocalResetSignal((value) => value + 1)}
            title="Reset peta"
            data-testid="map-reset"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)]/95 px-1.5 py-1 text-[10px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset peta
          </button>
        </div>
      )}

      <EdgeChip edge={EDGE_META.itf} side="bottom" />
      <EdgeChip edge={EDGE_META.psel} side="right" />

      <div
        data-testid="map-data-credit"
        className="pointer-events-none absolute right-3 top-3 z-[400] rounded-lg border border-[var(--border)] bg-[var(--surface)]/90 px-2.5 py-1 text-xs font-medium text-[var(--text-muted)]"
      >
        {KEMANTREN_SCHEMATIC
          ? 'Batas kemantren skematik · Data ilustrasi'
          : 'Batas kemantren GADM · Data ilustrasi'}
      </div>
    </div>
  );
}
