import React, { useEffect } from 'react';
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import type { ChargingStation } from '../types';

interface MapUpdaterProps {
  center: [number, number];
  zoom: number;
}

const MapRecenter: React.FC<MapUpdaterProps> = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom, { animate: true });
  }, [center, zoom, map]);
  return null;
};

interface StationMapProps {
  stations: ChargingStation[];
  selectedStationId?: number | null;
  onSelectStation?: (station: ChargingStation) => void;
  center?: [number, number];
  zoom?: number;
  polyline?: [number, number][];
  routePoints?: { label: string; lat: number; lng: number; color?: string }[];
  heightClass?: string;
}

export const StationMap: React.FC<StationMapProps> = ({
  stations,
  selectedStationId,
  onSelectStation,
  center = [19.9975, 73.7898],
  zoom = 12,
  polyline,
  routePoints,
  heightClass = 'h-[460px]',
}) => {
  return (
    <div className={`w-full overflow-hidden rounded-xl border border-line bg-midnight-800 ${heightClass}`}>
      <MapContainer center={center} zoom={zoom} scrollWheelZoom className="h-full w-full z-0">
        <MapRecenter center={center} zoom={zoom} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {polyline && polyline.length > 1 && (
          <Polyline
            positions={polyline}
            pathOptions={{ color: '#B8F36B', weight: 4, opacity: 0.9, dashArray: '8 6' }}
          />
        )}

        {routePoints?.map((pt) => (
          <CircleMarker
            key={pt.label}
            center={[pt.lat, pt.lng]}
            radius={9}
            pathOptions={{
              color: '#080D18',
              weight: 2,
              fillColor: pt.color || '#53D5E8',
              fillOpacity: 1,
            }}
          >
            <Popup>
              <div className="text-xs font-medium">{pt.label}</div>
            </Popup>
          </CircleMarker>
        ))}

        {stations.map((st) => {
          const isSelected = st.id === selectedStationId;
          const hasAvail = st.available_chargers > 0;
          const fillColor = isSelected ? '#B8F36B' : hasAvail ? '#53D5E8' : '#F59E0B';
          return (
            <CircleMarker
              key={st.id}
              center={[st.latitude, st.longitude]}
              radius={isSelected ? 11 : 8}
              pathOptions={{
                color: '#080D18',
                weight: 2,
                fillColor,
                fillOpacity: 0.95,
              }}
              eventHandlers={{
                click: () => onSelectStation?.(st),
              }}
            >
              <Popup>
                <div className="min-w-[200px] space-y-1.5 text-xs">
                  <div className="font-semibold text-sm text-ink-primary">{st.name}</div>
                  <div className="text-ink-secondary">{st.address}</div>
                  <div className="flex items-center justify-between pt-1 border-t border-line">
                    <span className="text-limevolt font-medium">
                      {st.available_chargers}/{st.total_chargers} available (demo)
                    </span>
                    <span className="text-ink-primary font-mono">₹{st.price_per_kwh}/kWh</span>
                  </div>
                  <div className="text-[11px] text-ink-secondary">
                    Max {st.max_speed_kw} kW · {st.connector_types.join(', ')}
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
};
