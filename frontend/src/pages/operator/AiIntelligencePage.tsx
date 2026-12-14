import React, { useEffect, useState } from 'react';
import {
  Activity,
  BrainCircuit,
  Check,
  RefreshCw,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { PlotlyChart } from '../../components/PlotlyChart';
import {
  DemoBanner,
  ErrorState,
  KpiCard,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../services/api';
import type { ChargingStation } from '../../types';

interface OverviewAI {
  models: {
    name: string;
    algorithm: string;
    status: string;
    last_trained: string;
    dataset_size: number;
    metrics: Record<string, number>;
  }[];
  insights: { title: string; detail: string; type: string }[];
}

interface ForecastResp {
  model_name: string;
  dataset_size: number;
  metrics: { mae: number; rmse: number; r2: number };
  comparison_metrics: {
    xgboost: { mae: number; rmse: number; r2: number };
    random_forest: { mae: number; rmse: number; r2: number };
  };
  historical_vs_predicted: { label: string; actual_kwh: number; predicted_kwh: number }[];
  hourly_forecast: { label: string; predicted_energy_kwh: number; estimated_sessions: number }[];
  station_demand: { station_name: string; predicted_energy_kwh: number }[];
  peak_periods: { label: string; predicted_energy_kwh: number; estimated_sessions: number }[];
}

interface AnomalyItem {
  id: number;
  session_code: string;
  station_name: string;
  charger_code: string;
  energy_consumed_kwh: number;
  duration_minutes: number;
  avg_power_kw: number;
  severity: string;
  anomaly_score: number;
  detection_reason: string;
  recommended_investigation: string;
  status: string;
}

interface MaintenanceItem {
  id: number;
  station_name: string;
  charger_code: string;
  connector_type: string;
  risk_level: string;
  health_score: number;
  observations: string;
  inspection_priority: string;
}

export const AiIntelligencePage: React.FC = () => {
  const { toast } = useToast();
  const [tab, setTab] = useState<'overview' | 'forecast' | 'anomalies' | 'maintenance'>('overview');
  const [overview, setOverview] = useState<OverviewAI | null>(null);
  const [forecast, setForecast] = useState<ForecastResp | null>(null);
  const [anomalies, setAnomalies] = useState<AnomalyItem[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceItem[]>([]);
  const [stations, setStations] = useState<ChargingStation[]>([]);

  const [modelType, setModelType] = useState<'xgboost' | 'random_forest'>('xgboost');
  const [horizonHours, setHorizonHours] = useState('24');
  const [stationFilter, setStationFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const loadAll = async (refresh = false) => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, fRes, aRes, mRes, stRes] = await Promise.all([
        api.get<OverviewAI>('/ai/overview', { params: { refresh } }),
        api.get<ForecastResp>('/ai/forecast', {
          params: {
            model_type: modelType,
            horizon_hours: Number(horizonHours),
            ...(stationFilter ? { station_id: Number(stationFilter) } : {}),
          },
        }),
        api.get<{ anomalies: AnomalyItem[] }>('/ai/anomaly-detection'),
        api.get<{ indicators: MaintenanceItem[] }>('/ai/maintenance'),
        api.get<ChargingStation[]>('/stations'),
      ]);
      setOverview(ovRes.data);
      setForecast(fRes.data);
      setAnomalies(aRes.data.anomalies);
      setMaintenance(mRes.data.indicators);
      setStations(stRes.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load AI Intelligence workspace.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll(false);
  }, []);

  const rerunForecast = async () => {
    setRunning(true);
    try {
      const res = await api.post<ForecastResp>('/ai/forecast', {
        model_type: modelType,
        horizon_hours: Number(horizonHours),
        station_id: stationFilter ? Number(stationFilter) : null,
      });
      setForecast(res.data);
      toast(`Forecast updated with ${res.data.model_name}`, 'success');
    } catch (err) {
      toast(extractApiError(err, 'Forecast execution failed.'), 'error');
    } finally {
      setRunning(false);
    }
  };

  const rescanAnomalies = async () => {
    setRunning(true);
    try {
      const res = await api.post<{ anomalies: AnomalyItem[]; anomalies_detected: number }>('/ai/anomaly-detection', {
        contamination: 0.08,
        rescan_database: true,
      });
      setAnomalies(res.data.anomalies);
      toast(`Isolation Forest flagged ${res.data.anomalies_detected} anomaly records`, 'info');
    } catch (err) {
      toast(extractApiError(err, 'Anomaly scan failed.'), 'error');
    } finally {
      setRunning(false);
    }
  };

  const updateAnomalyStatus = async (id: number, statusVal: string) => {
    try {
      await api.post(`/ai/anomaly-detection/${id}/status`, null, { params: { new_status: statusVal } });
      setAnomalies((prev) => prev.map((a) => (a.id === id ? { ...a, status: statusVal } : a)));
      toast(`Anomaly #${id} marked ${statusVal}`, 'success');
    } catch (err) {
      toast(extractApiError(err, 'Could not update anomaly status.'), 'error');
    }
  };

  const recomputeMaintenance = async () => {
    setRunning(true);
    try {
      const res = await api.post<{ indicators: MaintenanceItem[] }>('/ai/maintenance/recompute');
      setMaintenance(res.data.indicators);
      toast('Predictive maintenance indicators recomputed', 'success');
    } catch (err) {
      toast(extractApiError(err, 'Maintenance recompute failed.'), 'error');
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <LoadingState label="Training and loading ML intelligence modules..." />;
  if (error) return <ErrorState message={error} onRetry={() => loadAll(false)} />;

  return (
    <div>
      <PageHeader
        title="AI & Predictive Analytics Console"
        description="Python Scikit-learn & XGBoost forecasting, Isolation Forest anomaly detection, and predictive maintenance indicators."
        breadcrumbs={[{ label: 'Operator', to: '/operator' }, { label: 'AI Intelligence' }]}
        actions={
          <button
            onClick={() => loadAll(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-midnight-700 px-3.5 py-2 text-xs font-medium text-ink-primary hover:border-limevolt"
          >
            <RefreshCw className="h-3.5 w-3.5 text-limevolt" /> Retrain All Models
          </button>
        }
      />

      <DemoBanner message="Forecasts are statistical ML model estimates; anomaly flags and maintenance indicators highlight analytical patterns for operator review and do not prove physical hardware faults." />

      {/* Module Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-line pb-3">
        {[
          { id: 'overview', label: 'AI Overview', icon: <BrainCircuit className="h-3.5 w-3.5" /> },
          { id: 'forecast', label: 'Demand Forecasting', icon: <Activity className="h-3.5 w-3.5" /> },
          { id: 'anomalies', label: `Anomaly Detection (${anomalies.length})`, icon: <ShieldAlert className="h-3.5 w-3.5" /> },
          { id: 'maintenance', label: 'Predictive Maintenance', icon: <Wrench className="h-3.5 w-3.5" /> },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as typeof tab)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
              tab === item.id
                ? 'bg-limevolt text-midnight font-semibold'
                : 'border border-line bg-midnight-700 text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {overview.models.map((m) => (
              <div key={m.name} className="rounded-2xl border border-line bg-midnight-700 p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink-primary">{m.name}</h3>
                  <StatusBadge status={m.status} />
                </div>
                <p className="text-xs text-cyantech mt-1 font-mono">{m.algorithm}</p>
                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-line bg-midnight-800 p-2.5">
                    <span className="text-ink-muted">Dataset Rows</span>
                    <p className="mt-0.5 font-mono text-ink-primary">{m.dataset_size}</p>
                  </div>
                  <div className="rounded-xl border border-line bg-midnight-800 p-2.5">
                    <span className="text-ink-muted">Metrics</span>
                    <p className="mt-0.5 font-mono text-limevolt">
                      {Object.entries(m.metrics)
                        .map(([k, v]) => `${k.toUpperCase()}: ${v}`)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-[11px] text-ink-muted">
                  Last run: {new Date(m.last_trained).toLocaleString()}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-line bg-midnight-700 p-5">
            <h3 className="text-sm font-semibold text-ink-primary mb-3">System-Generated Intelligence Insights</h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {overview.insights.map((ins) => (
                <div key={ins.title} className="rounded-xl border border-line bg-midnight-800 p-4">
                  <p className="text-xs font-semibold text-limevolt">{ins.title}</p>
                  <p className="mt-1 text-xs text-ink-secondary leading-relaxed">{ins.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DEMAND FORECASTING */}
      {tab === 'forecast' && forecast && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-line bg-midnight-700 p-4 flex flex-wrap items-center gap-3 text-xs">
            <select
              value={modelType}
              onChange={(e) => setModelType(e.target.value as 'xgboost' | 'random_forest')}
              className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
            >
              <option value="xgboost">XGBoost Regressor</option>
              <option value="random_forest">Random Forest Regressor</option>
            </select>
            <select
              value={horizonHours}
              onChange={(e) => setHorizonHours(e.target.value)}
              className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
            >
              <option value="24">Next 24 Hours</option>
              <option value="48">Next 48 Hours</option>
              <option value="72">Next 72 Hours</option>
            </select>
            <select
              value={stationFilter}
              onChange={(e) => setStationFilter(e.target.value)}
              className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
            >
              <option value="">All Network Stations</option>
              {stations.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <button
              onClick={rerunForecast}
              disabled={running}
              className="rounded-xl bg-limevolt px-4 py-2 font-semibold text-midnight hover:bg-limevolt-hover disabled:opacity-60"
            >
              {running ? 'Training...' : 'Run Forecast'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <KpiCard title="Active Model" value={forecast.model_name} subtitle={`${forecast.dataset_size} training rows`} accent="cyan" />
            <KpiCard title="MAE" value={forecast.metrics.mae} subtitle="Mean Absolute Error (kWh)" accent="lime" />
            <KpiCard title="RMSE" value={forecast.metrics.rmse} subtitle="Root Mean Squared Error" accent="neutral" />
            <KpiCard title="R² Score" value={forecast.metrics.r2} subtitle="Holdout variance explained" accent="cyan" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-midnight-700 p-5">
              <h3 className="text-sm font-semibold text-ink-primary mb-2">Historical vs Predicted Demand (Holdout Evaluation)</h3>
              <PlotlyChart
                height={280}
                data={[
                  {
                    x: forecast.historical_vs_predicted.map((p) => p.label),
                    y: forecast.historical_vs_predicted.map((p) => p.actual_kwh),
                    type: 'scatter',
                    mode: 'lines',
                    name: 'Actual (kWh)',
                    line: { color: '#53D5E8', width: 2 },
                  },
                  {
                    x: forecast.historical_vs_predicted.map((p) => p.label),
                    y: forecast.historical_vs_predicted.map((p) => p.predicted_kwh),
                    type: 'scatter',
                    mode: 'lines',
                    name: 'Predicted (kWh)',
                    line: { color: '#B8F36B', width: 2, dash: 'dot' },
                  },
                ]}
              />
            </div>

            <div className="rounded-2xl border border-line bg-midnight-700 p-5">
              <h3 className="text-sm font-semibold text-ink-primary mb-2">Future Hourly Demand Forecast (Model Estimate)</h3>
              <PlotlyChart
                height={280}
                data={[
                  {
                    x: forecast.hourly_forecast.map((p) => p.label),
                    y: forecast.hourly_forecast.map((p) => p.predicted_energy_kwh),
                    type: 'scatter',
                    mode: 'lines+markers',
                    name: 'Estimated kWh',
                    line: { color: '#B8F36B', width: 2.5 },
                    fill: 'tozeroy',
                    fillcolor: 'rgba(184, 243, 107, 0.08)',
                  },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-midnight-700 p-5">
              <h3 className="text-sm font-semibold text-ink-primary mb-2">Station-Level Forecasted Demand</h3>
              <PlotlyChart
                height={250}
                data={[
                  {
                    x: forecast.station_demand.map((s) => s.station_name.slice(0, 18)),
                    y: forecast.station_demand.map((s) => s.predicted_energy_kwh),
                    type: 'bar',
                    marker: { color: '#53D5E8' },
                  },
                ]}
              />
            </div>

            <div className="rounded-2xl border border-line bg-midnight-700 p-5">
              <h3 className="text-sm font-semibold text-ink-primary mb-3">Peak Demand Periods</h3>
              <div className="space-y-2.5 text-xs">
                {forecast.peak_periods.map((pk, idx) => (
                  <div key={pk.label} className="flex items-center justify-between rounded-xl border border-line bg-midnight-800 px-3.5 py-2.5">
                    <div>
                      <span className="font-mono text-limevolt mr-2">Peak #{idx + 1}</span>
                      <span className="font-medium text-ink-primary">{pk.label}</span>
                    </div>
                    <div className="font-mono text-cyantech">
                      {pk.predicted_energy_kwh} kWh (~{pk.estimated_sessions} sessions)
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ANOMALY DETECTION */}
      {tab === 'anomalies' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-ink-secondary">
              Scikit-learn <code className="text-cyantech">IsolationForest</code> trained on duration, energy, power, cost ratio, and efficiency.
            </p>
            <button
              onClick={rescanAnomalies}
              disabled={running}
              className="rounded-xl bg-limevolt px-4 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover disabled:opacity-60"
            >
              {running ? 'Scanning...' : 'Run Isolation Forest Scan'}
            </button>
          </div>

          <div className="rounded-2xl border border-line bg-midnight-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-midnight-800/80 text-ink-muted uppercase">
                    <th className="py-3 px-4">Session</th>
                    <th className="py-3 px-4">Station / Charger</th>
                    <th className="py-3 px-4">Telemetry</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Detection Reason & Investigation</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {anomalies.map((a) => (
                    <tr key={a.id} className="hover:bg-midnight-800/40">
                      <td className="py-3 px-4 font-mono text-ink-primary">{a.session_code}</td>
                      <td className="py-3 px-4">
                        <p className="text-ink-primary">{a.station_name}</p>
                        <p className="text-[11px] text-ink-secondary">{a.charger_code}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-ink-secondary">
                        {a.energy_consumed_kwh} kWh · {a.duration_minutes}m · {a.avg_power_kw} kW
                      </td>
                      <td className="py-3 px-4"><StatusBadge status={a.severity} /></td>
                      <td className="py-3 px-4 max-w-md">
                        <p className="text-ink-primary">{a.detection_reason}</p>
                        <p className="text-[11px] text-cyantech mt-1">Action: {a.recommended_investigation}</p>
                      </td>
                      <td className="py-3 px-4"><StatusBadge status={a.status} /></td>
                      <td className="py-3 px-4 text-right">
                        {a.status !== 'resolved' && (
                          <button
                            onClick={() => updateAnomalyStatus(a.id, 'resolved')}
                            className="inline-flex items-center gap-1 rounded-lg border border-limevolt/30 bg-limevolt/10 px-2.5 py-1 text-[11px] font-medium text-limevolt"
                          >
                            <Check className="h-3 w-3" /> Resolve
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PREDICTIVE MAINTENANCE */}
      {tab === 'maintenance' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-ink-secondary">
              Predictive health indicators computed from historical charger durations, anomaly frequency, and status history.
            </p>
            <button
              onClick={recomputeMaintenance}
              disabled={running}
              className="rounded-xl bg-limevolt px-4 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover disabled:opacity-60"
            >
              {running ? 'Computing...' : 'Recompute Health Indicators'}
            </button>
          </div>

          <div className="rounded-2xl border border-line bg-midnight-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-midnight-800/80 text-ink-muted uppercase">
                    <th className="py-3 px-4">Charger</th>
                    <th className="py-3 px-4">Station</th>
                    <th className="py-3 px-4">Health Score</th>
                    <th className="py-3 px-4">Risk Level</th>
                    <th className="py-3 px-4">Observations</th>
                    <th className="py-3 px-4">Inspection Priority</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {maintenance.slice(0, 20).map((m) => (
                    <tr key={m.id} className="hover:bg-midnight-800/40">
                      <td className="py-3 px-4 font-mono font-semibold text-ink-primary">
                        {m.charger_code} <span className="text-ink-muted font-sans">({m.connector_type})</span>
                      </td>
                      <td className="py-3 px-4 text-ink-secondary">{m.station_name}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-limevolt">{m.health_score}/100</td>
                      <td className="py-3 px-4"><StatusBadge status={m.risk_level} /></td>
                      <td className="py-3 px-4 text-ink-secondary max-w-md">{m.observations}</td>
                      <td className="py-3 px-4 text-ink-primary">{m.inspection_priority}</td>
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
