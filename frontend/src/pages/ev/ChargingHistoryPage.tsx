import React, { useCallback, useEffect, useState } from 'react';
import { Activity, BatteryCharging, IndianRupee, Search, Zap } from 'lucide-react';
import { PlotlyChart } from '../../components/PlotlyChart';
import {
  DemoBanner,
  EmptyState,
  ErrorState,
  KpiCard,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/ui';
import { api, extractApiError } from '../../services/api';
import type { ChargingSession, ChargingStation } from '../../types';

interface SessionsResponse {
  summary: {
    total_sessions: number;
    total_energy_kwh: number;
    total_cost_inr: number;
    avg_energy_kwh: number;
    total_duration_minutes: number;
  };
  sessions: ChargingSession[];
}

export const ChargingHistoryPage: React.FC = () => {
  const [data, setData] = useState<SessionsResponse | null>(null);
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [stationId, setStationId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = { sort_by: sortBy };
      if (search.trim()) params.search = search.trim();
      if (stationId) params.station_id = stationId;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;

      const res = await api.get<SessionsResponse>('/sessions', { params });
      setData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load charging history.'));
    } finally {
      setLoading(false);
    }
  }, [search, stationId, startDate, endDate, sortBy]);

  useEffect(() => {
    api.get<ChargingStation[]>('/stations').then((r) => setStations(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const sessions = data?.sessions || [];
  const chartSessions = [...sessions].slice(0, 20).reverse();

  return (
    <div>
      <PageHeader
        title="Charging Session History"
        description="Review database-backed charging sessions, energy delivery trends, and simulated billing records."
        breadcrumbs={[{ label: 'EV Portal', to: '/ev' }, { label: 'Charging History' }]}
      />

      <DemoBanner message="Displayed charging sessions and cost totals represent simulated demonstration records stored in the VoltMind database." />

      {/* Filters */}
      <div className="mb-6 rounded-2xl border border-line bg-midnight-700 p-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-ink-muted absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search session or station..."
            className="w-full rounded-xl border border-line bg-midnight-800 pl-8 pr-3 py-2 text-ink-primary"
          />
        </div>
        <select
          value={stationId}
          onChange={(e) => setStationId(e.target.value)}
          className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
        >
          <option value="">All Stations</option>
          {stations.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
        />
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="energy_desc">Highest Energy</option>
          <option value="cost_desc">Highest Cost</option>
        </select>
      </div>

      {loading ? (
        <LoadingState label="Loading session analytics..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadHistory} />
      ) : !data || sessions.length === 0 ? (
        <EmptyState title="No sessions match filters" description="Adjust date or station filters to view sessions." />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard title="Sessions" value={data.summary.total_sessions} icon={<Activity className="h-4 w-4" />} accent="cyan" />
            <KpiCard title="Total Energy" value={`${data.summary.total_energy_kwh} kWh`} icon={<Zap className="h-4 w-4" />} accent="lime" />
            <KpiCard title="Avg / Session" value={`${data.summary.avg_energy_kwh} kWh`} icon={<BatteryCharging className="h-4 w-4" />} accent="neutral" />
            <KpiCard title="Total Spend (Demo)" value={`₹${data.summary.total_cost_inr}`} icon={<IndianRupee className="h-4 w-4" />} accent="cyan" />
          </div>

          <div className="rounded-2xl border border-line bg-midnight-700 p-5">
            <h2 className="text-sm font-semibold text-ink-primary mb-2">Energy Consumption Trend (Last 20 Matching Sessions)</h2>
            <PlotlyChart
              height={260}
              data={[
                {
                  x: chartSessions.map((s) => s.session_code),
                  y: chartSessions.map((s) => s.energy_consumed_kwh),
                  type: 'bar',
                  name: 'Energy (kWh)',
                  marker: { color: '#B8F36B' },
                },
                {
                  x: chartSessions.map((s) => s.session_code),
                  y: chartSessions.map((s) => s.avg_power_kw),
                  type: 'scatter',
                  mode: 'lines+markers',
                  name: 'Avg Power (kW)',
                  line: { color: '#53D5E8', width: 2 },
                },
              ]}
            />
          </div>

          <div className="rounded-2xl border border-line bg-midnight-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-midnight-800/80 text-ink-muted uppercase">
                    <th className="py-3 px-4">Session ID</th>
                    <th className="py-3 px-4">Station</th>
                    <th className="py-3 px-4">Vehicle</th>
                    <th className="py-3 px-4">Start Time</th>
                    <th className="py-3 px-4">Duration</th>
                    <th className="py-3 px-4">Energy</th>
                    <th className="py-3 px-4">Total Cost</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {sessions.map((s) => (
                    <tr key={s.id} className="hover:bg-midnight-800/40">
                      <td className="py-3 px-4 font-mono text-ink-primary">{s.session_code}</td>
                      <td className="py-3 px-4 text-ink-secondary">{s.station_name}</td>
                      <td className="py-3 px-4 text-ink-secondary">{s.vehicle_name || '—'}</td>
                      <td className="py-3 px-4 text-ink-secondary tabular-nums">
                        {new Date(s.start_time).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-ink-secondary">{s.duration_minutes} min</td>
                      <td className="py-3 px-4 font-mono text-limevolt">{s.energy_consumed_kwh} kWh</td>
                      <td className="py-3 px-4 font-mono text-ink-primary">₹{s.total_cost}</td>
                      <td className="py-3 px-4"><StatusBadge status={s.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
