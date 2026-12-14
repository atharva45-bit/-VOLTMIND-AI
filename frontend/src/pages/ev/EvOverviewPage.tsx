import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BatteryCharging,
  CalendarCheck,
  Car,
  Compass,
  MapPin,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  DemoBanner,
  EmptyState,
  ErrorState,
  KpiCard,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { api, extractApiError } from '../../services/api';
import type {
  ChargingSession,
  ChargingStation,
  Reservation,
  StationRecommendation,
  Vehicle,
} from '../../types';

export const EvOverviewPage: React.FC = () => {
  const { user } = useAuth();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [sessions, setSessions] = useState<ChargingSession[]>([]);
  const [recs, setRecs] = useState<StationRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [vRes, sRes, rRes, sessRes] = await Promise.all([
        api.get<Vehicle[]>('/vehicles'),
        api.get<ChargingStation[]>('/stations', { params: { lat: 19.9975, lng: 73.7898 } }),
        api.get<Reservation[]>('/reservations'),
        api.get<{ sessions: ChargingSession[] }>('/sessions'),
      ]);
      setVehicles(vRes.data);
      setStations(sRes.data.slice(0, 4));
      setReservations(rRes.data.filter((r) => r.status === 'confirmed' || r.status === 'pending').slice(0, 4));
      setSessions(sessRes.data.sessions.slice(0, 5));

      const activeEv = vRes.data.find((v) => v.is_active_vehicle) || vRes.data[0];
      const recRes = await api.post<{ recommendations: StationRecommendation[] }>('/recommendations', {
        latitude: 19.9975,
        longitude: 73.7898,
        connector_type: activeEv?.connector_type || null,
        energy_needed_kwh: activeEv ? Math.max(10, Math.round(activeEv.battery_capacity_kwh * 0.4)) : 25,
        top_k: 3,
      });
      setRecs(recRes.data.recommendations);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load EV dashboard.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) return <LoadingState label="Loading your EV intelligence workspace..." />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const activeVehicle = vehicles.find((v) => v.is_active_vehicle) || vehicles[0];

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${user?.full_name.split(' ')[0]}`}
        description="Your active EV telemetry overview, personalized AI charger recommendations, and upcoming bookings."
        breadcrumbs={[{ label: 'EV Portal' }, { label: 'Overview' }]}
        actions={
          <>
            <Link
              to="/ev/route-planner"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-midnight-700 px-3.5 py-2 text-xs font-medium text-ink-primary hover:bg-midnight-600 transition-colors"
            >
              <Compass className="h-3.5 w-3.5 text-cyantech" /> Plan Route
            </Link>
            <Link
              to="/ev/stations"
              className="inline-flex items-center gap-1.5 rounded-xl bg-limevolt px-3.5 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover transition-colors"
            >
              <MapPin className="h-3.5 w-3.5" /> Find Chargers
            </Link>
          </>
        }
      />

      <DemoBanner message="Vehicle battery levels and station availability reflect simulated demonstration values rather than live hardware BMS or OCPP telemetry." />

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Active Vehicle"
          value={activeVehicle ? activeVehicle.name : 'No EV Added'}
          subtitle={activeVehicle ? `${activeVehicle.manufacturer} ${activeVehicle.model}` : 'Register an EV'}
          badge={activeVehicle?.connector_type}
          icon={<Car className="h-4 w-4" />}
          accent="cyan"
        />
        <KpiCard
          title="Battery Level (Simulated)"
          value={activeVehicle ? `${activeVehicle.battery_percentage}%` : '--'}
          subtitle={activeVehicle ? `${activeVehicle.available_energy_kwh} / ${activeVehicle.battery_capacity_kwh} kWh` : ''}
          icon={<BatteryCharging className="h-4 w-4" />}
          accent="lime"
        />
        <KpiCard
          title="Estimated Range"
          value={activeVehicle ? `${activeVehicle.estimated_range_km} km` : '--'}
          subtitle={activeVehicle ? `@ ${activeVehicle.energy_consumption_kwh_per_100km} kWh/100km` : ''}
          icon={<Compass className="h-4 w-4" />}
          accent="cyan"
        />
        <KpiCard
          title="Upcoming Reservations"
          value={reservations.length}
          subtitle={`${sessions.length} recent charging session(s)`}
          icon={<CalendarCheck className="h-4 w-4" />}
          accent="neutral"
        />
      </div>

      {/* Main Content Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Personalized AI Recommendations */}
        <div className="lg:col-span-7 rounded-2xl border border-line bg-midnight-700 p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-limevolt" />
              <h2 className="text-sm font-semibold text-ink-primary">
                Personalized AI Recommendations
              </h2>
            </div>
            <Link to="/ev/stations" className="text-xs text-limevolt hover:underline">
              Explore all
            </Link>
          </div>

          {recs.length === 0 ? (
            <EmptyState title="No recommendations yet" description="Add a vehicle to match compatible chargers." />
          ) : (
            <div className="space-y-3">
              {recs.map((rec) => (
                <div
                  key={rec.station_id}
                  className="rounded-xl border border-line bg-midnight-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-cyantech">#{rec.rank}</span>
                      <h3 className="text-sm font-semibold text-ink-primary">{rec.station_name}</h3>
                      <span className="rounded bg-limevolt/15 px-1.5 py-0.5 text-[11px] font-semibold text-limevolt tabular-nums">
                        {rec.recommendation_score}/100
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-secondary">
                      {rec.distance_km} km · {rec.available_chargers}/{rec.total_chargers} free · ₹{rec.price_per_kwh}/kWh · ~{rec.estimated_charging_minutes} min
                    </p>
                    <p className="mt-1 text-[11px] text-ink-muted">{rec.reasons[0]}</p>
                  </div>
                  <Link
                    to="/ev/stations"
                    className="shrink-0 rounded-lg border border-line bg-midnight-700 px-3 py-1.5 text-xs font-medium text-ink-primary hover:border-limevolt hover:text-limevolt transition-colors"
                  >
                    Reserve
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Reservations & Nearby Stations */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-line bg-midnight-700 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-ink-primary">Upcoming Reservations</h2>
              <Link to="/ev/reservations" className="text-xs text-cyantech hover:underline">
                Manage
              </Link>
            </div>
            {reservations.length === 0 ? (
              <EmptyState title="No upcoming bookings" description="Reserve a bay from Find Chargers." />
            ) : (
              <div className="space-y-2.5">
                {reservations.map((r) => (
                  <div key={r.id} className="rounded-xl border border-line bg-midnight-800 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-medium text-ink-primary">{r.booking_code}</span>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="mt-1 text-ink-secondary">{r.station_name} · {r.charger_code}</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      {new Date(r.start_time).toLocaleString()} · Est. ₹{r.estimated_cost}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-midnight-700 p-5">
            <h2 className="text-sm font-semibold text-ink-primary mb-3">Nearby Hubs (Demo)</h2>
            <div className="space-y-2.5">
              {stations.map((st) => (
                <div key={st.id} className="flex items-center justify-between rounded-xl border border-line bg-midnight-800 px-3 py-2.5 text-xs">
                  <div>
                    <p className="font-medium text-ink-primary">{st.name}</p>
                    <p className="text-[11px] text-ink-secondary">
                      {st.distance_km} km · Max {st.max_speed_kw} kW
                    </p>
                  </div>
                  <span className="font-mono text-limevolt">
                    {st.available_chargers}/{st.total_chargers}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Charging Activity */}
      <div className="mt-6 rounded-2xl border border-line bg-midnight-700 p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-cyantech" />
            <h2 className="text-sm font-semibold text-ink-primary">Recent Charging Activity (Simulated)</h2>
          </div>
          <Link to="/ev/history" className="text-xs text-limevolt hover:underline">
            Full history
          </Link>
        </div>
        {sessions.length === 0 ? (
          <EmptyState title="No charging sessions yet" description="Completed charging sessions appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-ink-muted uppercase">
                  <th className="py-2.5 pr-4">Session</th>
                  <th className="py-2.5 pr-4">Station</th>
                  <th className="py-2.5 pr-4">Vehicle</th>
                  <th className="py-2.5 pr-4">Energy</th>
                  <th className="py-2.5 pr-4">Duration</th>
                  <th className="py-2.5 pr-4">Cost</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-midnight-800/40">
                    <td className="py-2.5 pr-4 font-mono text-ink-primary">{s.session_code}</td>
                    <td className="py-2.5 pr-4 text-ink-secondary">{s.station_name}</td>
                    <td className="py-2.5 pr-4 text-ink-secondary">{s.vehicle_name || '—'}</td>
                    <td className="py-2.5 pr-4 font-mono text-limevolt">{s.energy_consumed_kwh} kWh</td>
                    <td className="py-2.5 pr-4 tabular-nums text-ink-secondary">{s.duration_minutes} min</td>
                    <td className="py-2.5 pr-4 font-mono text-ink-primary">₹{s.total_cost}</td>
                    <td className="py-2.5"><StatusBadge status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
