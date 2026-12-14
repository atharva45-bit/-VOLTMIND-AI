import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Compass, Navigation } from 'lucide-react';
import { StationMap } from '../../components/StationMap';
import { DemoBanner, EmptyState, LoadingState, PageHeader } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../services/api';
import type { ChargingStation, Vehicle } from '../../types';

interface RoutePlanResponse {
  origin: { name: string; latitude: number; longitude: number; resolution: string };
  destination: { name: string; latitude: number; longitude: number; resolution: string };
  vehicle: {
    id: number;
    name: string;
    connector_type: string;
    current_battery_pct: number;
    estimated_range_km: number;
  };
  estimated_distance_km: number;
  estimated_duration_minutes: number;
  estimated_energy_consumption_kwh: number;
  estimated_arrival_battery_pct: number;
  min_arrival_battery_pct: number;
  charging_stop_required: boolean;
  suggested_stations: {
    station_id: number;
    name: string;
    city: string;
    address: string;
    latitude: number;
    longitude: number;
    distance_from_origin_km: number;
    detour_km: number;
    available_chargers: number;
    max_power_kw: number;
    price_per_kwh: number;
    compatible_available: boolean;
  }[];
  polyline: [number, number][];
  routing_source: string;
  is_estimated_route: boolean;
  assumptions: string;
}

const CITY_PRESETS = ['Nashik', 'College Road, Nashik', 'Igatpuri', 'Sinnar', 'Shirdi', 'Pune', 'Mumbai', 'Aurangabad'];

export const RoutePlannerPage: React.FC = () => {
  const { toast } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);

  const [originName, setOriginName] = useState('Nashik');
  const [destinationName, setDestinationName] = useState('Pune');
  const [vehicleId, setVehicleId] = useState<number | ''>('');
  const [batteryPct, setBatteryPct] = useState('65');
  const [minArrivalPct, setMinArrivalPct] = useState('20');
  const [planning, setPlanning] = useState(false);
  const [plan, setPlan] = useState<RoutePlanResponse | null>(null);

  useEffect(() => {
    Promise.all([api.get<Vehicle[]>('/vehicles'), api.get<ChargingStation[]>('/stations')])
      .then(([vRes, sRes]) => {
        setVehicles(vRes.data);
        setStations(sRes.data);
        const active = vRes.data.find((v) => v.is_active_vehicle) || vRes.data[0];
        if (active) {
          setVehicleId(active.id);
          setBatteryPct(String(active.battery_percentage));
        }
      })
      .finally(() => setLoadingInit(false));
  }, []);

  const handlePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleId) {
      toast('Please add/select a vehicle first.', 'error');
      return;
    }
    setPlanning(true);
    try {
      const res = await api.post<RoutePlanResponse>('/route-planning', {
        origin_name: originName,
        destination_name: destinationName,
        vehicle_id: Number(vehicleId),
        current_battery_pct: Number(batteryPct),
        min_arrival_battery_pct: Number(minArrivalPct),
      });
      setPlan(res.data);
    } catch (err) {
      toast(extractApiError(err, 'Failed to calculate route.'), 'error');
    } finally {
      setPlanning(false);
    }
  };

  if (loadingInit) return <LoadingState label="Initializing route intelligence..." />;

  const mapCenter: [number, number] = plan
    ? [(plan.origin.latitude + plan.destination.latitude) / 2, (plan.origin.longitude + plan.destination.longitude) / 2]
    : [19.4, 73.65];

  return (
    <div>
      <PageHeader
        title="Smart Route & Charging Planner"
        description="Estimate journey energy requirements, arrival state-of-charge, and corridor charging stops."
        breadcrumbs={[{ label: 'EV Portal', to: '/ev' }, { label: 'Route Planner' }]}
      />

      <DemoBanner message="Unless an external routing API key is configured, routes use VoltMind's seeded corridor distance estimator (Haversine × 1.24 highway tortuosity factor) and simulated battery readings." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form + Summary */}
        <div className="lg:col-span-5 space-y-5">
          <form onSubmit={handlePlan} className="rounded-2xl border border-line bg-midnight-700 p-5 space-y-4 text-xs">
            <div>
              <label className="block text-ink-secondary mb-1">Starting Location</label>
              <input
                list="city-presets"
                value={originName}
                onChange={(e) => setOriginName(e.target.value)}
                className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                required
              />
            </div>

            <div>
              <label className="block text-ink-secondary mb-1">Destination</label>
              <input
                list="city-presets"
                value={destinationName}
                onChange={(e) => setDestinationName(e.target.value)}
                className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                required
              />
              <datalist id="city-presets">
                {CITY_PRESETS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-ink-secondary mb-1">Selected EV</label>
              <select
                value={vehicleId}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setVehicleId(id);
                  const found = vehicles.find((v) => v.id === id);
                  if (found) setBatteryPct(String(found.battery_percentage));
                }}
                className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.battery_capacity_kwh} kWh · {v.connector_type})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-ink-secondary mb-1">Current Battery %</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={batteryPct}
                  onChange={(e) => setBatteryPct(e.target.value)}
                  className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                />
              </div>
              <div>
                <label className="block text-ink-secondary mb-1">Min Arrival Battery %</label>
                <input
                  type="number"
                  min={5}
                  max={80}
                  value={minArrivalPct}
                  onChange={(e) => setMinArrivalPct(e.target.value)}
                  className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={planning || vehicles.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-limevolt py-2.5 text-xs font-semibold text-midnight hover:bg-limevolt-hover transition-colors disabled:opacity-60"
            >
              <Navigation className="h-3.5 w-3.5" />
              {planning ? 'Calculating Route...' : 'Calculate Intelligent Route'}
            </button>
          </form>

          {plan && (
            <div className="rounded-2xl border border-line bg-midnight-700 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-cyantech">
                  Journey Assessment
                </span>
                <span className="rounded-md border border-line bg-midnight-800 px-2 py-0.5 text-[10px] text-ink-secondary">
                  {plan.is_estimated_route ? 'Estimated Corridor Model' : 'External ORS Route'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-line bg-midnight-800 p-3">
                  <span className="text-ink-muted">Est. Distance</span>
                  <p className="mt-1 text-base font-semibold text-ink-primary tabular-nums">
                    {plan.estimated_distance_km} km
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-midnight-800 p-3">
                  <span className="text-ink-muted">Energy Required</span>
                  <p className="mt-1 text-base font-semibold text-cyantech tabular-nums">
                    {plan.estimated_energy_consumption_kwh} kWh
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-midnight-800 p-3">
                  <span className="text-ink-muted">Arrival Battery</span>
                  <p
                    className={`mt-1 text-base font-semibold tabular-nums ${
                      plan.estimated_arrival_battery_pct < plan.min_arrival_battery_pct
                        ? 'text-rose-400'
                        : 'text-limevolt'
                    }`}
                  >
                    {plan.estimated_arrival_battery_pct}%
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-midnight-800 p-3">
                  <span className="text-ink-muted">Est. Drive Time</span>
                  <p className="mt-1 text-base font-semibold text-ink-primary tabular-nums">
                    {plan.estimated_duration_minutes} min
                  </p>
                </div>
              </div>

              <div
                className={`rounded-xl border p-3.5 flex items-start gap-2.5 text-xs ${
                  plan.charging_stop_required
                    ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                    : 'border-limevolt/35 bg-limevolt/10 text-limevolt'
                }`}
              >
                {plan.charging_stop_required ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-semibold">
                    {plan.charging_stop_required
                      ? 'Intermediate charging stop recommended'
                      : 'Journey achievable without charging stop'}
                  </p>
                  <p className="mt-0.5 text-[11px] opacity-90">{plan.assumptions}</p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary mb-2">
                  Corridor Charging Hubs
                </h4>
                {plan.suggested_stations.length === 0 ? (
                  <EmptyState title="No hubs along corridor" description="Try another destination." />
                ) : (
                  <div className="space-y-2">
                    {plan.suggested_stations.map((st) => (
                      <div key={st.station_id} className="rounded-xl border border-line bg-midnight-800 p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-ink-primary">{st.name}</span>
                          <span className="font-mono text-limevolt">{st.max_power_kw} kW</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-ink-secondary">
                          {st.city} · Detour ~{st.detour_km} km · {st.available_chargers} free (demo) · ₹{st.price_per_kwh}/kWh
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Interactive Map */}
        <div className="lg:col-span-7">
          <StationMap
            stations={stations}
            center={mapCenter}
            zoom={plan ? 8 : 9}
            polyline={plan?.polyline}
            routePoints={
              plan
                ? [
                    { label: `Start: ${plan.origin.name}`, lat: plan.origin.latitude, lng: plan.origin.longitude, color: '#B8F36B' },
                    { label: `Dest: ${plan.destination.name}`, lat: plan.destination.latitude, lng: plan.destination.longitude, color: '#F43F5E' },
                  ]
                : undefined
            }
            heightClass="h-[580px]"
          />
          {!plan && (
            <div className="mt-4 rounded-xl border border-line bg-midnight-700/70 p-4 text-xs text-ink-secondary flex items-center gap-2">
              <Compass className="h-4 w-4 text-cyantech shrink-0" />
              Enter your starting location, destination, and vehicle state-of-charge on the left to visualize the estimated corridor and suggested charging hubs.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
