import React, { useEffect, useState } from 'react';
import { BatteryCharging, Calculator, CheckCircle2, Compass, Zap } from 'lucide-react';
import { DemoBanner, KpiCard, LoadingState, PageHeader } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../services/api';
import type { ChargingSession, Vehicle } from '../../types';

interface BatteryRangeResult {
  vehicle_label: string;
  battery_capacity_kwh: number;
  battery_percentage: number;
  energy_consumption_kwh_per_100km: number;
  available_energy_kwh: number;
  estimated_range_km: number;
  trip_distance_km: number;
  trip_energy_required_kwh: number;
  estimated_arrival_battery_pct: number;
  journey_feasible_without_stop: boolean;
  formula: string;
}

export const BatteryInsightsPage: React.FC = () => {
  const { toast } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [sessions, setSessions] = useState<ChargingSession[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | ''>('');
  const [socOverride, setSocOverride] = useState('78');
  const [tripDist, setTripDist] = useState('140');
  const [result, setResult] = useState<BatteryRangeResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get<Vehicle[]>('/vehicles'), api.get<{ sessions: ChargingSession[] }>('/sessions')])
      .then(([vRes, sRes]) => {
        setVehicles(vRes.data);
        setSessions(sRes.data.sessions.slice(0, 6));
        const active = vRes.data.find((v) => v.is_active_vehicle) || vRes.data[0];
        if (active) {
          setSelectedVehicleId(active.id);
          setSocOverride(String(active.battery_percentage));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const runEstimate = async (vid: number | '', soc: string, dist: string) => {
    try {
      const res = await api.post<BatteryRangeResult>('/ai/battery-range', {
        vehicle_id: vid || null,
        battery_percentage: Number(soc),
        trip_distance_km: Number(dist),
      });
      setResult(res.data);
    } catch (err) {
      toast(extractApiError(err, 'Failed to calculate battery range.'), 'error');
    }
  };

  useEffect(() => {
    if (!loading) {
      runEstimate(selectedVehicleId, socOverride, tripDist);
    }
  }, [loading]);

  if (loading) return <LoadingState label="Loading battery intelligence..." />;

  const activeVehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];

  return (
    <div>
      <PageHeader
        title="Battery Intelligence & Range Estimation"
        description="Transparent energy math and journey feasibility analysis based on your EV profile."
        breadcrumbs={[{ label: 'EV Portal', to: '/ev' }, { label: 'Battery Insights' }]}
      />

      <DemoBanner message="Battery percentage inputs and BMS capacity figures are simulated values—VoltMind AI does not read live CAN-bus telemetry from physical vehicles." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Simulated Battery %"
          value={`${result?.battery_percentage ?? activeVehicle?.battery_percentage ?? '--'}%`}
          subtitle="Simulated SoC input"
          icon={<BatteryCharging className="h-4 w-4" />}
          accent="lime"
        />
        <KpiCard
          title="Estimated Range"
          value={`${result?.estimated_range_km ?? activeVehicle?.estimated_range_km ?? '--'} km`}
          subtitle={`${result?.available_energy_kwh ?? '--'} kWh available`}
          icon={<Compass className="h-4 w-4" />}
          accent="cyan"
        />
        <KpiCard
          title="Battery Capacity"
          value={`${result?.battery_capacity_kwh ?? activeVehicle?.battery_capacity_kwh ?? '--'} kWh`}
          subtitle="Gross rated pack"
          icon={<Zap className="h-4 w-4" />}
          accent="neutral"
        />
        <KpiCard
          title="Energy Efficiency"
          value={`${result?.energy_consumption_kwh_per_100km ?? activeVehicle?.energy_consumption_kwh_per_100km ?? '--'}`}
          subtitle="kWh / 100 km"
          icon={<Calculator className="h-4 w-4" />}
          accent="cyan"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-2xl border border-line bg-midnight-700 p-6">
          <h2 className="text-sm font-semibold text-ink-primary">Journey Energy Simulator</h2>
          <p className="mt-1 text-xs text-ink-secondary">
            Computes <code className="text-cyantech">(Available kWh / kWh per 100km) × 100</code> via <code className="text-cyantech">/api/ai/battery-range</code>.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runEstimate(selectedVehicleId, socOverride, tripDist);
            }}
            className="mt-5 space-y-4 text-xs"
          >
            <div>
              <label className="block text-ink-secondary mb-1">Vehicle Profile</label>
              <select
                value={selectedVehicleId}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setSelectedVehicleId(id);
                  const found = vehicles.find((v) => v.id === id);
                  if (found) setSocOverride(String(found.battery_percentage));
                }}
                className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.battery_capacity_kwh} kWh · {v.energy_consumption_kwh_per_100km} kWh/100km)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-ink-secondary mb-1">Battery % (Simulated)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={socOverride}
                  onChange={(e) => setSocOverride(e.target.value)}
                  className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                />
              </div>
              <div>
                <label className="block text-ink-secondary mb-1">Planned Trip Distance (km)</label>
                <input
                  type="number"
                  min={1}
                  max={2000}
                  value={tripDist}
                  onChange={(e) => setTripDist(e.target.value)}
                  className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              className="rounded-xl bg-limevolt px-4 py-2 font-semibold text-midnight hover:bg-limevolt-hover transition-colors"
            >
              Estimate Journey Energy
            </button>
          </form>

          {result && (
            <div className="mt-5 rounded-xl border border-line bg-midnight-800 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-ink-secondary">Trip Energy Requirement</span>
                <span className="font-mono text-cyantech">{result.trip_energy_required_kwh} kWh</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Estimated Arrival SoC</span>
                <span className="font-mono text-ink-primary">{result.estimated_arrival_battery_pct}%</span>
              </div>
              <div className="pt-2 border-t border-line flex items-center gap-2">
                <CheckCircle2
                  className={`h-4 w-4 ${result.journey_feasible_without_stop ? 'text-limevolt' : 'text-amber-300'}`}
                />
                <span className={result.journey_feasible_without_stop ? 'text-limevolt' : 'text-amber-200'}>
                  {result.journey_feasible_without_stop
                    ? 'Journey feasible with >=15% arrival reserve.'
                    : 'Charging stop recommended before reaching destination.'}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-line bg-midnight-700 p-6">
          <h2 className="text-sm font-semibold text-ink-primary mb-3">Recent Charging Replenishment</h2>
          <div className="space-y-2.5">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-xl border border-line bg-midnight-800 px-3.5 py-2.5 text-xs">
                <div>
                  <p className="font-medium text-ink-primary">{s.station_name}</p>
                  <p className="text-[11px] text-ink-muted">
                    {s.session_code} · {new Date(s.start_time).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-semibold text-limevolt">+{s.energy_consumed_kwh} kWh</p>
                  <p className="text-[11px] text-ink-secondary">{s.duration_minutes} min</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
