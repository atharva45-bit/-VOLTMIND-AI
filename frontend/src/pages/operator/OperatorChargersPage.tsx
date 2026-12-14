import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, PlugZap, Plus, Trash2 } from 'lucide-react';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../services/api';
import type { Charger, ChargingStation } from '../../types';

export const OperatorChargersPage: React.FC = () => {
  const { toast } = useToast();
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [chargers, setChargers] = useState<Charger[]>([]);
  const [stationFilter, setStationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCharger, setEditingCharger] = useState<Charger | null>(null);
  const [targetStationId, setTargetStationId] = useState<number>(1);
  const [code, setCode] = useState('');
  const [connector, setConnector] = useState('CCS2');
  const [powerKw, setPowerKw] = useState('60');
  const [price, setPrice] = useState('16.5');
  const [statusVal, setStatusVal] = useState('available');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Charger | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [stRes, chRes] = await Promise.all([
        api.get<ChargingStation[]>('/stations'),
        api.get<Charger[]>('/chargers', {
          params: {
            ...(stationFilter ? { station_id: stationFilter } : {}),
            ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
          },
        }),
      ]);
      setStations(stRes.data);
      setChargers(chRes.data);
      if (stRes.data.length > 0 && !targetStationId) setTargetStationId(stRes.data[0].id);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load chargers.'));
    } finally {
      setLoading(false);
    }
  }, [stationFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stationMap = new Map(stations.map((s) => [s.id, s.name]));

  const openAdd = () => {
    setEditingCharger(null);
    setTargetStationId(stations[0]?.id || 1);
    setCode('VM-NEW-01');
    setConnector('CCS2');
    setPowerKw('60');
    setPrice('16.5');
    setStatusVal('available');
    setModalOpen(true);
  };

  const openEdit = (c: Charger) => {
    setEditingCharger(c);
    setTargetStationId(c.station_id);
    setCode(c.charger_code);
    setConnector(c.connector_type);
    setPowerKw(String(c.max_power_kw));
    setPrice(String(c.price_per_kwh));
    setStatusVal(c.status);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        charger_code: code.trim(),
        connector_type: connector,
        max_power_kw: Number(powerKw),
        price_per_kwh: Number(price),
        status: statusVal,
      };
      if (editingCharger) {
        await api.put(`/chargers/${editingCharger.id}`, payload);
        toast('Charger updated', 'success');
      } else {
        await api.post(`/chargers/station/${targetStationId}`, payload);
        toast('Charger point added', 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast(extractApiError(err, 'Failed to save charger.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const quickStatus = async (c: Charger, newStatus: string) => {
    try {
      await api.put(`/chargers/${c.id}`, { status: newStatus });
      toast(`${c.charger_code} set to ${newStatus}`, 'success');
      await loadData();
    } catch (err) {
      toast(extractApiError(err, 'Could not update status.'), 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/chargers/${deleteTarget.id}`);
      toast(`Removed ${deleteTarget.charger_code}`, 'info');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast(extractApiError(err, 'Failed to delete charger.'), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Charger Bay Management"
        description="Manage individual charging points, connector types, rated kW output, pricing, and operational state."
        breadcrumbs={[{ label: 'Operator', to: '/operator' }, { label: 'Chargers' }]}
        actions={
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-limevolt px-4 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover"
          >
            <Plus className="h-4 w-4" /> Add Charger
          </button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3 text-xs">
        <select
          value={stationFilter}
          onChange={(e) => setStationFilter(e.target.value)}
          className="rounded-xl border border-line bg-midnight-700 px-3 py-2 text-ink-primary"
        >
          <option value="">All Stations</option>
          {stations.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-line bg-midnight-700 px-3 py-2 text-ink-primary"
        >
          <option value="all">All Statuses</option>
          <option value="available">Available</option>
          <option value="occupied">Occupied</option>
          <option value="maintenance">Maintenance</option>
          <option value="offline">Offline</option>
        </select>
      </div>

      {loading ? (
        <LoadingState label="Loading chargers..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : chargers.length === 0 ? (
        <EmptyState title="No chargers found" description="Try another filter or add a new charger point." />
      ) : (
        <div className="rounded-2xl border border-line bg-midnight-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-midnight-800/80 text-ink-muted uppercase">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Station</th>
                  <th className="py-3 px-4">Connector</th>
                  <th className="py-3 px-4">Max Speed</th>
                  <th className="py-3 px-4">Tariff</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Quick Toggle</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {chargers.map((c) => (
                  <tr key={c.id} className="hover:bg-midnight-800/40">
                    <td className="py-3 px-4 font-mono font-semibold text-ink-primary">
                      <span className="inline-flex items-center gap-1.5">
                        <PlugZap className="h-3.5 w-3.5 text-cyantech" /> {c.charger_code}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-ink-secondary">{stationMap.get(c.station_id) || `Station #${c.station_id}`}</td>
                    <td className="py-3 px-4 text-ink-primary">{c.connector_type}</td>
                    <td className="py-3 px-4 font-mono text-limevolt">{c.max_power_kw} kW</td>
                    <td className="py-3 px-4 font-mono text-ink-primary">₹{c.price_per_kwh}/kWh</td>
                    <td className="py-3 px-4"><StatusBadge status={c.status} /></td>
                    <td className="py-3 px-4">
                      <select
                        value={c.status}
                        onChange={(e) => quickStatus(c, e.target.value)}
                        className="rounded-lg border border-line bg-midnight-800 px-2 py-1 text-[11px] text-ink-primary"
                      >
                        <option value="available">Available</option>
                        <option value="occupied">Occupied</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="offline">Offline</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openEdit(c)}
                          className="rounded-lg border border-line bg-midnight-800 p-1.5 text-ink-secondary hover:text-ink-primary"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(c)}
                          className="rounded-lg border border-line bg-midnight-800 p-1.5 text-ink-secondary hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-line bg-midnight-700 p-6 shadow-panel">
            <h3 className="text-base font-semibold text-ink-primary">
              {editingCharger ? 'Edit Charger Point' : 'Add Charger Point'}
            </h3>
            <form onSubmit={handleSave} className="mt-4 space-y-3 text-xs">
              {!editingCharger && (
                <div>
                  <label className="block text-ink-secondary mb-1">Station</label>
                  <select
                    value={targetStationId}
                    onChange={(e) => setTargetStationId(Number(e.target.value))}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  >
                    {stations.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-ink-secondary mb-1">Charger Code</label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary uppercase"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-ink-secondary mb-1">Connector</label>
                  <select
                    value={connector}
                    onChange={(e) => setConnector(e.target.value)}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  >
                    <option value="CCS2">CCS2</option>
                    <option value="Type 2">Type 2</option>
                    <option value="CHAdeMO">CHAdeMO</option>
                    <option value="GB/T">GB/T</option>
                  </select>
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Max Power (kW)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={powerKw}
                    onChange={(e) => setPowerKw(e.target.value)}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Price (₹/kWh)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={1}
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Status</label>
                  <select
                    value={statusVal}
                    onChange={(e) => setStatusVal(e.target.value)}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  >
                    <option value="available">Available</option>
                    <option value="occupied">Occupied</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="offline">Offline</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2.5 pt-3 border-t border-line">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-line px-4 py-2 text-ink-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="rounded-xl bg-limevolt px-4 py-2 font-semibold text-midnight">
                  {saving ? 'Saving...' : 'Save Charger'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Charger"
        message={`Remove charger ${deleteTarget?.charger_code}?`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
