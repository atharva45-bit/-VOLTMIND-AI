import React, { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle, Play, Zap } from 'lucide-react';
import {
  DemoBanner,
  EmptyState,
  ErrorState,
  KpiCard,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../services/api';
import type { ChargingSession, ChargingStation } from '../../types';

export const OperatorSessionsPage: React.FC = () => {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<ChargingSession[]>([]);
  const [summary, setSummary] = useState<{ total_sessions: number; total_energy_kwh: number; total_cost_inr: number } | null>(null);
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [simOpen, setSimOpen] = useState(false);
  const [simStationId, setSimStationId] = useState<number>(1);
  const [simChargerId, setSimChargerId] = useState<number>(1);
  const [simEnergy, setSimEnergy] = useState('22.5');
  const [simDuration, setSimDuration] = useState('35');
  const [simSubmitting, setSimSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sessRes, stRes] = await Promise.all([
        api.get<{ summary: typeof summary; sessions: ChargingSession[] }>('/sessions', {
          params: statusFilter !== 'all' ? { status: statusFilter } : undefined,
        }),
        api.get<ChargingStation[]>('/stations'),
      ]);
      setSessions(sessRes.data.sessions);
      setSummary(sessRes.data.summary);
      setStations(stRes.data);
      if (stRes.data.length > 0 && stRes.data[0].chargers.length > 0) {
        setSimStationId(stRes.data[0].id);
        setSimChargerId(stRes.data[0].chargers[0].id);
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to load sessions.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSessions = sessions.filter((s) => s.status === 'active');

  const handleStartSimulated = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimSubmitting(true);
    try {
      await api.post('/sessions/simulate', {
        station_id: simStationId,
        charger_id: simChargerId,
        energy_consumed_kwh: Number(simEnergy),
        duration_minutes: Number(simDuration),
        status: 'active',
      });
      toast('Simulated active charging session started', 'success');
      setSimOpen(false);
      await loadData();
    } catch (err) {
      toast(extractApiError(err, 'Could not start simulated session.'), 'error');
    } finally {
      setSimSubmitting(false);
    }
  };

  const handleComplete = async (s: ChargingSession) => {
    try {
      await api.post(`/sessions/${s.id}/complete`, {
        energy_consumed_kwh: s.energy_consumed_kwh,
        duration_minutes: s.duration_minutes,
      });
      toast(`Completed simulated session ${s.session_code}`, 'success');
      await loadData();
    } catch (err) {
      toast(extractApiError(err, 'Could not complete session.'), 'error');
    }
  };

  const selectedStation = stations.find((st) => st.id === simStationId);

  return (
    <div>
      <PageHeader
        title="Charging Session Monitoring"
        description="Monitor active and completed charging sessions across the operator network."
        breadcrumbs={[{ label: 'Operator', to: '/operator' }, { label: 'Charging Sessions' }]}
        actions={
          <div className="flex items-center gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-line bg-midnight-700 px-3 py-2 text-xs text-ink-primary"
            >
              <option value="all">All Sessions</option>
              <option value="active">Active (Simulated)</option>
              <option value="completed">Completed</option>
            </select>
            <button
              onClick={() => setSimOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-limevolt px-4 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover"
            >
              <Play className="h-3.5 w-3.5" /> Start Simulated Session
            </button>
          </div>
        }
      />

      <DemoBanner message="Live physical OCPP charger integration is out of current scope; active session telemetry and updates below are software-simulated." />

      {loading ? (
        <LoadingState label="Loading charging sessions..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiCard title="Active Simulated Sessions" value={activeSessions.length} icon={<Activity className="h-4 w-4" />} accent="lime" />
            <KpiCard title="Total Sessions Logged" value={summary?.total_sessions ?? 0} icon={<Zap className="h-4 w-4" />} accent="cyan" />
            <KpiCard title="Total Energy Delivered" value={`${summary?.total_energy_kwh ?? 0} kWh`} subtitle={`₹${summary?.total_cost_inr ?? 0} ledger value`} icon={<Zap className="h-4 w-4" />} accent="neutral" />
          </div>

          {sessions.length === 0 ? (
            <EmptyState title="No sessions found" description="Start a simulated session or adjust filters." />
          ) : (
            <div className="rounded-2xl border border-line bg-midnight-700 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-midnight-800/80 text-ink-muted uppercase">
                      <th className="py-3 px-4">Session</th>
                      <th className="py-3 px-4">Station & Charger</th>
                      <th className="py-3 px-4">Vehicle</th>
                      <th className="py-3 px-4">Energy / Avg Power</th>
                      <th className="py-3 px-4">Duration</th>
                      <th className="py-3 px-4">Cost</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {sessions.slice(0, 50).map((s) => (
                      <tr key={s.id} className="hover:bg-midnight-800/40">
                        <td className="py-3 px-4">
                          <span className="font-mono font-semibold text-ink-primary">{s.session_code}</span>
                          {s.is_simulated && (
                            <span className="ml-2 rounded bg-midnight-800 px-1.5 py-0.5 text-[10px] text-ink-muted border border-line">
                              SIM
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-ink-primary">{s.station_name}</p>
                          <p className="text-[11px] text-ink-secondary">{s.charger_code}</p>
                        </td>
                        <td className="py-3 px-4 text-ink-secondary">{s.vehicle_name || 'Walk-in EV'}</td>
                        <td className="py-3 px-4 font-mono">
                          <span className="text-limevolt">{s.energy_consumed_kwh} kWh</span>
                          <span className="text-ink-muted ml-1.5">({s.avg_power_kw} kW)</span>
                        </td>
                        <td className="py-3 px-4 tabular-nums text-ink-secondary">{s.duration_minutes} min</td>
                        <td className="py-3 px-4 font-mono text-ink-primary">₹{s.total_cost}</td>
                        <td className="py-3 px-4"><StatusBadge status={s.status} /></td>
                        <td className="py-3 px-4 text-right">
                          {s.status === 'active' && (
                            <button
                              onClick={() => handleComplete(s)}
                              className="inline-flex items-center gap-1 rounded-lg bg-limevolt/15 border border-limevolt/30 px-2.5 py-1 text-[11px] font-medium text-limevolt hover:bg-limevolt/25"
                            >
                              <CheckCircle className="h-3 w-3" /> Complete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {simOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form onSubmit={handleStartSimulated} className="w-full max-w-md rounded-2xl border border-line bg-midnight-700 p-6 shadow-panel space-y-4 text-xs">
            <h3 className="text-base font-semibold text-ink-primary">Start Simulated Charging Session</h3>
            <div>
              <label className="block text-ink-secondary mb-1">Station</label>
              <select
                value={simStationId}
                onChange={(e) => {
                  const sid = Number(e.target.value);
                  setSimStationId(sid);
                  const st = stations.find((x) => x.id === sid);
                  if (st?.chargers[0]) setSimChargerId(st.chargers[0].id);
                }}
                className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
              >
                {stations.map((st) => (
                  <option key={st.id} value={st.id}>{st.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-ink-secondary mb-1">Charger Bay</label>
              <select
                value={simChargerId}
                onChange={(e) => setSimChargerId(Number(e.target.value))}
                className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
              >
                {selectedStation?.chargers.map((c) => (
                  <option key={c.id} value={c.id}>{c.charger_code} ({c.connector_type} · {c.max_power_kw} kW)</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-ink-secondary mb-1">Energy (kWh)</label>
                <input type="number" step="0.5" min="1" value={simEnergy} onChange={(e) => setSimEnergy(e.target.value)} className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary" />
              </div>
              <div>
                <label className="block text-ink-secondary mb-1">Duration (min)</label>
                <input type="number" step="1" min="5" value={simDuration} onChange={(e) => setSimDuration(e.target.value)} className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSimOpen(false)} className="rounded-xl border border-line px-4 py-2 text-ink-secondary">Cancel</button>
              <button type="submit" disabled={simSubmitting} className="rounded-xl bg-limevolt px-4 py-2 font-semibold text-midnight">
                {simSubmitting ? 'Starting...' : 'Start Simulation'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
