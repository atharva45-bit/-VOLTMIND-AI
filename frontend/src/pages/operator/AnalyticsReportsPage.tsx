import React, { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { PlotlyChart } from '../../components/PlotlyChart';
import { DemoBanner, ErrorState, KpiCard, LoadingState, PageHeader } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../services/api';
import type { ChargingStation, Fleet } from '../../types';

interface ReportPayload {
  summary: {
    total_sessions: number;
    total_revenue_inr: number;
    total_energy_kwh: number;
    avg_duration_minutes: number;
  };
  hourly_distribution: { hour: number; sessions: number; energy_kwh: number; revenue: number }[];
  daily_trends: { date: string; sessions: number; energy_kwh: number; revenue: number }[];
  station_comparison: { station_name: string; sessions: number; energy_kwh: number; revenue: number }[];
  connector_breakdown: { connector_type: string; sessions: number; energy_kwh: number; revenue: number }[];
  fleet_performance: { fleet_id: number; fleet_name: string; region: string; vehicle_count: number; sessions: number; energy_kwh: number; revenue_inr: number }[];
}

export const AnalyticsReportsPage: React.FC<{ mode?: 'analytics' | 'reports' }> = ({ mode = 'analytics' }) => {
  const { toast } = useToast();
  const [data, setData] = useState<ReportPayload | null>(null);
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [fleets, setFleets] = useState<Fleet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [stationId, setStationId] = useState('');
  const [fleetId, setFleetId] = useState('');
  const [connectorType, setConnectorType] = useState('all');

  useEffect(() => {
    Promise.all([api.get<ChargingStation[]>('/stations'), api.get<Fleet[]>('/fleets')])
      .then(([sRes, fRes]) => {
        setStations(sRes.data);
        setFleets(fRes.data);
      })
      .catch(() => {});
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = {};
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      if (stationId) params.station_id = stationId;
      if (fleetId) params.fleet_id = fleetId;
      if (connectorType !== 'all') params.connector_type = connectorType;

      const res = await api.get<ReportPayload>('/analytics/reports', { params });
      setData(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load analytics reports.'));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, stationId, fleetId, connectorType]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleExportCsv = async () => {
    try {
      const params: Record<string, string> = {};
      if (stationId) params.station_id = stationId;
      if (fleetId) params.fleet_id = fleetId;
      if (connectorType !== 'all') params.connector_type = connectorType;

      const res = await api.get('/analytics/export-csv', { params, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', 'voltmind_charging_report.csv');
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast('CSV report downloaded', 'success');
    } catch (err) {
      toast(extractApiError(err, 'CSV export failed.'), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title={mode === 'reports' ? 'Operational Reports & CSV Export' : 'Analytics & Utilization'}
        description="Interactive Plotly analytics queried directly from the VoltMind database across stations, fleets, and connector standards."
        breadcrumbs={[{ label: 'Operator', to: '/operator' }, { label: mode === 'reports' ? 'Reports' : 'Analytics' }]}
        actions={
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-limevolt px-4 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        }
      />

      <DemoBanner message="All revenue, energy, and utilization metrics are aggregated from PostgreSQL/SQLite demonstration session records." />

      {/* Filter Bar */}
      <div className="mb-6 rounded-2xl border border-line bg-midnight-700 p-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary" />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary" />
        <select value={stationId} onChange={(e) => setStationId(e.target.value)} className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary">
          <option value="">All Stations</option>
          {stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={fleetId} onChange={(e) => setFleetId(e.target.value)} className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary">
          <option value="">All Fleets</option>
          {fleets.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <select value={connectorType} onChange={(e) => setConnectorType(e.target.value)} className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary">
          <option value="all">All Connector Types</option>
          <option value="CCS2">CCS2</option>
          <option value="Type 2">Type 2</option>
          <option value="CHAdeMO">CHAdeMO</option>
        </select>
      </div>

      {loading ? (
        <LoadingState label="Running analytics queries..." />
      ) : error || !data ? (
        <ErrorState message={error} onRetry={loadReports} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard title="Matching Sessions" value={data.summary.total_sessions} accent="cyan" />
            <KpiCard title="Total Revenue (Demo)" value={`₹${data.summary.total_revenue_inr.toLocaleString()}`} accent="lime" />
            <KpiCard title="Total Energy" value={`${data.summary.total_energy_kwh} kWh`} accent="cyan" />
            <KpiCard title="Avg Duration" value={`${data.summary.avg_duration_minutes} min`} accent="neutral" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-midnight-700 p-5">
              <h2 className="text-sm font-semibold text-ink-primary mb-2">Peak Usage Analysis (By Hour of Day)</h2>
              <PlotlyChart
                height={270}
                data={[
                  {
                    x: data.hourly_distribution.map((h) => `${h.hour}:00`),
                    y: data.hourly_distribution.map((h) => h.sessions),
                    type: 'bar',
                    name: 'Sessions',
                    marker: { color: '#B8F36B' },
                  },
                ]}
              />
            </div>

            <div className="rounded-2xl border border-line bg-midnight-700 p-5">
              <h2 className="text-sm font-semibold text-ink-primary mb-2">Daily Energy & Revenue Trends</h2>
              <PlotlyChart
                height={270}
                data={[
                  {
                    x: data.daily_trends.map((d) => d.date),
                    y: data.daily_trends.map((d) => d.revenue),
                    type: 'scatter',
                    mode: 'lines',
                    name: 'Revenue (₹)',
                    line: { color: '#53D5E8', width: 2.5 },
                  },
                  {
                    x: data.daily_trends.map((d) => d.date),
                    y: data.daily_trends.map((d) => d.energy_kwh),
                    type: 'scatter',
                    mode: 'lines',
                    name: 'Energy (kWh)',
                    line: { color: '#B8F36B', width: 2 },
                  },
                ]}
              />
            </div>

            <div className="rounded-2xl border border-line bg-midnight-700 p-5">
              <h2 className="text-sm font-semibold text-ink-primary mb-2">Station Revenue Comparison</h2>
              <PlotlyChart
                height={270}
                data={[
                  {
                    x: data.station_comparison.map((s) => s.station_name.slice(0, 18)),
                    y: data.station_comparison.map((s) => s.revenue),
                    type: 'bar',
                    marker: { color: '#53D5E8' },
                  },
                ]}
              />
            </div>

            <div className="rounded-2xl border border-line bg-midnight-700 p-5">
              <h2 className="text-sm font-semibold text-ink-primary mb-2">Energy by Connector Standard</h2>
              <PlotlyChart
                height={270}
                data={[
                  {
                    labels: data.connector_breakdown.map((c) => c.connector_type),
                    values: data.connector_breakdown.map((c) => c.energy_kwh),
                    type: 'pie',
                    hole: 0.5,
                    marker: { colors: ['#B8F36B', '#53D5E8', '#F59E0B', '#A855F7'] },
                  },
                ]}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-midnight-700 p-5">
            <h2 className="text-sm font-semibold text-ink-primary mb-3">Fleet Performance Summary</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-ink-muted uppercase">
                    <th className="py-2.5 pr-4">Fleet</th>
                    <th className="py-2.5 pr-4">Region</th>
                    <th className="py-2.5 pr-4">Vehicles</th>
                    <th className="py-2.5 pr-4">Sessions</th>
                    <th className="py-2.5 pr-4">Energy</th>
                    <th className="py-2.5">Spend (Demo)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {data.fleet_performance.map((fp) => (
                    <tr key={fp.fleet_id}>
                      <td className="py-2.5 pr-4 font-medium text-ink-primary">{fp.fleet_name}</td>
                      <td className="py-2.5 pr-4 text-ink-secondary">{fp.region}</td>
                      <td className="py-2.5 pr-4 tabular-nums">{fp.vehicle_count}</td>
                      <td className="py-2.5 pr-4 tabular-nums">{fp.sessions}</td>
                      <td className="py-2.5 pr-4 font-mono text-limevolt">{fp.energy_kwh} kWh</td>
                      <td className="py-2.5 font-mono text-ink-primary">₹{fp.revenue_inr}</td>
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
