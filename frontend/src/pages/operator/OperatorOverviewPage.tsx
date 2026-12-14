import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CalendarCheck,
  IndianRupee,
  MapPin,
  PlugZap,
  Zap,
} from 'lucide-react';
import { PlotlyChart } from '../../components/PlotlyChart';
import { DemoBanner, ErrorState, KpiCard, LoadingState, PageHeader, StatusBadge } from '../../components/ui';
import { api, extractApiError } from '../../services/api';
import type { Charger, Reservation } from '../../types';

interface OverviewData {
  kpis: {
    total_stations: number;
    total_chargers: number;
    available_chargers: number;
    occupied_chargers: number;
    maintenance_chargers: number;
    active_reservations: number;
    active_sessions: number;
    total_sessions: number;
    total_revenue_inr: number;
    total_energy_kwh: number;
    station_utilization_pct: number;
    open_anomalies: number;
    high_risk_maintenance: number;
  };
  daily_trend: { date: string; revenue: number; energy_kwh: number; sessions: number }[];
  station_breakdown: {
    station_id: number;
    station_name: string;
    utilization_pct: number;
    revenue: number;
    sessions: number;
  }[];
}

export const OperatorOverviewPage: React.FC = () => {
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [recentBookings, setRecentBookings] = useState<Reservation[]>([]);
  const [chargers, setChargers] = useState<Charger[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, resRes, chRes] = await Promise.all([
        api.get<OverviewData>('/analytics/overview'),
        api.get<Reservation[]>('/reservations'),
        api.get<Charger[]>('/chargers'),
      ]);
      setOverview(ovRes.data);
      setRecentBookings(resRes.data.slice(0, 5));
      setChargers(chRes.data.slice(0, 8));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load operator overview.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  if (loading) return <LoadingState label="Aggregating operator network metrics..." />;
  if (error || !overview) return <ErrorState message={error} onRetry={loadAll} />;

  const k = overview.kpis;

  return (
    <div>
      <PageHeader
        title="Operator Network Overview"
        description="Real-time database aggregation of station capacity, simulated sessions, revenue trends, and AI operational alerts."
        breadcrumbs={[{ label: 'Operator' }, { label: 'Overview' }]}
        actions={
          <Link
            to="/operator/ai"
            className="inline-flex items-center gap-1.5 rounded-xl bg-limevolt px-3.5 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover transition-colors"
          >
            Open AI Intelligence
          </Link>
        }
      />

      <DemoBanner message="Charger occupancy, session telemetry, and revenue figures are computed from seeded and simulated demonstration database records." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Total Stations" value={k.total_stations} subtitle="Active demo network" icon={<MapPin className="h-4 w-4" />} accent="cyan" />
        <KpiCard title="Charging Points" value={k.total_chargers} subtitle={`${k.available_chargers} available · ${k.occupied_chargers} occupied`} icon={<PlugZap className="h-4 w-4" />} accent="lime" />
        <KpiCard title="Active Reservations" value={k.active_reservations} subtitle={`${k.active_sessions} live simulated session(s)`} icon={<CalendarCheck className="h-4 w-4" />} accent="neutral" />
        <KpiCard title="Total Sessions" value={k.total_sessions} subtitle={`${k.total_energy_kwh} kWh delivered`} icon={<Activity className="h-4 w-4" />} accent="cyan" />
        <KpiCard title="Revenue (Demo Ledger)" value={`₹${k.total_revenue_inr.toLocaleString()}`} subtitle="Simulated session billing" icon={<IndianRupee className="h-4 w-4" />} accent="lime" />
        <KpiCard title="Station Utilisation" value={`${k.station_utilization_pct}%`} subtitle="Occupied / total capacity" icon={<Zap className="h-4 w-4" />} accent="cyan" />
        <KpiCard title="Open AI Anomalies" value={k.open_anomalies} subtitle="Isolation Forest flags" icon={<AlertTriangle className="h-4 w-4" />} accent="amber" />
        <KpiCard title="High-Risk Maint." value={k.high_risk_maintenance} subtitle="Predictive indicators" icon={<AlertTriangle className="h-4 w-4" />} accent="rose" />
      </div>

      {/* Charts */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-line bg-midnight-700 p-5">
          <h2 className="text-sm font-semibold text-ink-primary mb-2">14-Day Revenue & Energy Trend</h2>
          <PlotlyChart
            height={280}
            data={[
              {
                x: overview.daily_trend.map((d) => d.date),
                y: overview.daily_trend.map((d) => d.revenue),
                type: 'scatter',
                mode: 'lines+markers',
                name: 'Revenue (₹)',
                line: { color: '#B8F36B', width: 2.5 },
              },
              {
                x: overview.daily_trend.map((d) => d.date),
                y: overview.daily_trend.map((d) => d.energy_kwh),
                type: 'bar',
                name: 'Energy (kWh)',
                marker: { color: 'rgba(83, 213, 232, 0.5)' },
              },
            ]}
          />
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-line bg-midnight-700 p-5">
          <h2 className="text-sm font-semibold text-ink-primary mb-2">Station Utilisation (%)</h2>
          <PlotlyChart
            height={280}
            data={[
              {
                x: overview.station_breakdown.slice(0, 7).map((s) => s.station_name.slice(0, 16)),
                y: overview.station_breakdown.slice(0, 7).map((s) => s.utilization_pct),
                type: 'bar',
                marker: { color: '#53D5E8' },
              },
            ]}
          />
        </div>
      </div>

      {/* Recent Bookings & Charger Status */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-line bg-midnight-700 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-ink-primary">Recent Bookings</h2>
            <Link to="/operator/reservations" className="text-xs text-limevolt hover:underline">View all</Link>
          </div>
          <div className="space-y-2.5 text-xs">
            {recentBookings.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl border border-line bg-midnight-800 px-3.5 py-2.5">
                <div>
                  <p className="font-medium text-ink-primary">
                    <span className="font-mono text-cyantech mr-2">{r.booking_code}</span>
                    {r.station_name}
                  </p>
                  <p className="text-[11px] text-ink-secondary mt-0.5">
                    {r.user_name} · {r.charger_code} · ₹{r.estimated_cost}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-line bg-midnight-700 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-ink-primary">Charger Status Snapshot</h2>
            <Link to="/operator/chargers" className="text-xs text-cyantech hover:underline">Manage</Link>
          </div>
          <div className="space-y-2 text-xs">
            {chargers.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl border border-line bg-midnight-800 px-3 py-2">
                <div>
                  <span className="font-mono font-medium text-ink-primary">{c.charger_code}</span>
                  <span className="ml-2 text-ink-secondary">{c.connector_type} · {c.max_power_kw} kW</span>
                </div>
                <StatusBadge status={c.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
