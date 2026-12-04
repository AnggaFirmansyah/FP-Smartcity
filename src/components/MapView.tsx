import L from 'leaflet';
import { useMemo } from 'react';
import {
  CircleMarker,
  GeoJSON,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
} from 'react-leaflet';
import type { Theme } from '../app/theme';
import kemantrenRaw from '../data/kemantren.geojson?raw';
import { PROCESSING_SITES } from '../data/points';

const kemantrenGeo = JSON.parse(kemantrenRaw) as GeoJSON.FeatureCollection;
import { formatSimTime } from '../sim/clock';
import type { MonitoringPoint, PointStatus, ResidentReport, TruckState } from '../sim/store';
import { StatusBadge } from './StatusBadge';

export interface MapLayers {
  alur: boolean;
  armada: boolean;
  laporan: boolean;
}

interface MapViewProps {
  theme: Theme;
  points: MonitoringPoint[];
  trucks: TruckState[];
  reports: ResidentReport[];
  layers: MapLayers;
  selectedPointId: string | null;
  onSelectPoint: (id: string | null) => void;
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

function createTruckIcon(label: string): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [68, 24],
    iconAnchor: [34, 12],
    html: `<div style="display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:999px;background:var(--surface);border:1.5px solid var(--accent);color:var(--text);font-size:11px;font-weight:600;white-space:nowrap;"><span>●</span><span>${label}</span></div>`,
  });
}

function createPointLabelIcon(name: string, fillPct: number, status: PointStatus): L.DivIcon {
  const color = STATUS_VAR[status];
  return L.divIcon({
    className: '',
    iconSize: [110, 22],
    iconAnchor: [55, -10],
    html: `<div style="display:inline-flex;align-items:center;gap:5px;padding:1px 6px;border-radius:6px;background:var(--surface);border:1px solid ${color};color:var(--text);font-size:11px;font-weight:600;white-space:nowrap;"><span>${name}</span><span style="color:${color};font-variant-numeric:tabular-nums;">${fillPct}%</span></div>`,
  });
}

export function MapView({
  theme,
  points,
  trucks,
  reports,
  layers,
  selectedPointId,
  onSelectPoint,
}: MapViewProps) {
  const tileUrl =
    theme === 'dark'
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'
      : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png';

  const flowRoutes = useMemo(() => {
    const itf = PROCESSING_SITES[0];
    const psel = PROCESSING_SITES[1];
    const kemantrenOrigins: [number, number][] = [
      [-7.781, 110.352], // Tegalrejo -> TPS3R 1
      [-7.8, 110.356], // Ngampilan -> Depo Utama
      [-7.813, 110.374], // Mergangsan -> TPS3R 2
      [-7.785, 110.381], // Gondokusuman -> TPS3R 3
    ];

    const inbound = points.map((pt, idx) => [
      kemantrenOrigins[idx % kemantrenOrigins.length],
      [pt.lat, pt.lng] as [number, number],
    ]);

    const outbound = points.map((pt, idx) => {
      const target = idx % 2 === 0 ? itf : psel;
      return [
        [pt.lat, pt.lng] as [number, number],
        [target.lat, target.lng] as [number, number],
      ];
    });

    return [...inbound, ...outbound];
  }, [points]);

  return (
    <div className="relative h-full min-h-[420px] w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
      <MapContainer
        center={YOGYA_CENTER}
        zoom={13}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          key={theme}
          url={tileUrl}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
        />

        <GeoJSON
          data={kemantrenGeo}
          style={() => ({
            color: 'var(--accent)',
            weight: 1.25,
            opacity: 0.65,
            fillColor: 'var(--accent)',
            fillOpacity: 0.08,
          })}
          onEachFeature={(feature, layer) => {
            const name = feature.properties?.name ?? 'Kemantren';
            layer.bindTooltip(`${name} (skematik)`, { sticky: true });
          }}
        />

        {layers.alur &&
          flowRoutes.map((positions, idx) => (
            <Polyline
              key={`flow-${idx}`}
              positions={positions}
              pathOptions={{
                color: 'var(--accent)',
                weight: 2.5,
                opacity: 0.75,
                dashArray: '8 6',
                className: 'waste-flow-line',
              }}
            />
          ))}

        {PROCESSING_SITES.map((site) => (
          <CircleMarker
            key={site.id}
            center={[site.lat, site.lng]}
            radius={9}
            pathOptions={{
              color: 'var(--accent)',
              fillColor: 'var(--surface)',
              fillOpacity: 1,
              weight: 2.5,
            }}
          >
            <Tooltip permanent direction="right" offset={[10, 0]}>
              <span className="text-xs font-semibold">{site.name}</span>
            </Tooltip>
          </CircleMarker>
        ))}

        {points.map((pt) => {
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
              }}
              eventHandlers={{
                click: () => onSelectPoint(pt.id),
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

        {points.map((pt) => (
          <Marker
            key={`lbl-${pt.id}`}
            position={[pt.lat, pt.lng]}
            icon={createPointLabelIcon(pt.name, pt.fillPct, pt.status)}
            interactive={false}
          />
        ))}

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
          reports.map((rep, idx) => (
            <CircleMarker
              key={rep.id}
              center={[-7.801 + idx * 0.004, 110.365 + idx * 0.004]}
              radius={7}
              pathOptions={{
                color: 'var(--warn)',
                fillColor: 'var(--warn)',
                fillOpacity: 0.85,
                weight: 2,
              }}
            >
              <Tooltip>
                <span className="text-xs">
                  Laporan: {rep.locationLabel} ({rep.status})
                </span>
              </Tooltip>
            </CircleMarker>
          ))}
      </MapContainer>

      <div className="pointer-events-none absolute left-14 top-3 z-[400] rounded-lg border border-[var(--border)] bg-[var(--surface)]/90 px-2.5 py-1 text-xs font-medium text-[var(--text-muted)]">
        Batas kemantren skematik · Data ilustrasi
      </div>
    </div>
  );
}
