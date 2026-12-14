import React, { useEffect, useState } from 'react';
import { Edit2, MapPin, Plus, Trash2 } from 'lucide-react';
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
import type { ChargingStation } from '../../types';

const INITIAL_STATION = {
  name: '',
  address: '',
  city: 'Nashik',
  state: 'Maharashtra',
  latitude: '19.9975',
  longitude: '73.7898',
  operating_hours: '24/7',
  status: 'active',
  price_per_kwh: '16.5',
};

export const OperatorStationsPage: React.FC = () => {
  const { toast } = useToast();
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(INITIAL_STATION);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ChargingStation | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadStations = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<ChargingStation[]>('/stations');
      setStations(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load stations.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStations();
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm(INITIAL_STATION);
    setModalOpen(true);
  };

  const openEdit = (st: ChargingStation) => {
    setEditingId(st.id);
    setForm({
      name: st.name,
      address: st.address,
      city: st.city,
      state: st.state,
      latitude: String(st.latitude),
      longitude: String(st.longitude),
      operating_hours: st.operating_hours,
      status: st.status,
      price_per_kwh: String(st.price_per_kwh),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        operating_hours: form.operating_hours.trim(),
        status: form.status,
        price_per_kwh: Number(form.price_per_kwh),
      };
      if (editingId) {
        await api.put(`/stations/${editingId}`, payload);
        toast('Station updated', 'success');
      } else {
        await api.post('/stations', payload);
        toast('Charging station created', 'success');
      }
      setModalOpen(false);
      await loadStations();
    } catch (err) {
      toast(extractApiError(err, 'Failed to save station.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/stations/${deleteTarget.id}`);
      toast(`Deleted ${deleteTarget.name}`, 'info');
      setDeleteTarget(null);
      await loadStations();
    } catch (err) {
      toast(extractApiError(err, 'Could not delete station.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Station Management"
        description="Add, edit, or configure EV charging hubs, tariffs, operating hours, and coordinates."
        breadcrumbs={[{ label: 'Operator', to: '/operator' }, { label: 'Stations' }]}
        actions={
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-limevolt px-4 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover"
          >
            <Plus className="h-4 w-4" /> Add Station
          </button>
        }
      />

      {loading ? (
        <LoadingState label="Loading charging stations..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadStations} />
      ) : stations.length === 0 ? (
        <EmptyState title="No stations registered" description="Create your first charging hub." />
      ) : (
        <div className="rounded-2xl border border-line bg-midnight-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-midnight-800/80 text-ink-muted uppercase">
                  <th className="py-3 px-4">Station</th>
                  <th className="py-3 px-4">City / Coords</th>
                  <th className="py-3 px-4">Chargers</th>
                  <th className="py-3 px-4">Base Tariff</th>
                  <th className="py-3 px-4">Hours</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {stations.map((st) => (
                  <tr key={st.id} className="hover:bg-midnight-800/40">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-ink-primary">{st.name}</p>
                      <p className="text-[11px] text-ink-secondary">{st.address}</p>
                    </td>
                    <td className="py-3 px-4 text-ink-secondary">
                      <div>{st.city}, {st.state}</div>
                      <div className="font-mono text-[10px] text-ink-muted inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {st.latitude.toFixed(4)}, {st.longitude.toFixed(4)}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-limevolt">
                      {st.available_chargers}/{st.total_chargers} free
                    </td>
                    <td className="py-3 px-4 font-mono text-ink-primary">₹{st.price_per_kwh}/kWh</td>
                    <td className="py-3 px-4 text-ink-secondary">{st.operating_hours}</td>
                    <td className="py-3 px-4"><StatusBadge status={st.status} /></td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openEdit(st)}
                          className="rounded-lg border border-line bg-midnight-800 p-1.5 text-ink-secondary hover:text-ink-primary"
                          title="Edit station"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(st)}
                          className="rounded-lg border border-line bg-midnight-800 p-1.5 text-ink-secondary hover:text-rose-400"
                          title="Delete station"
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
          <div className="w-full max-w-lg rounded-2xl border border-line bg-midnight-700 p-6 shadow-panel">
            <h3 className="text-base font-semibold text-ink-primary">
              {editingId ? 'Edit Charging Station' : 'Add Charging Station'}
            </h3>
            <form onSubmit={handleSave} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block text-ink-secondary mb-1">Station Name</label>
                <input
                  required
                  minLength={3}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                />
              </div>
              <div>
                <label className="block text-ink-secondary mb-1">Address</label>
                <input
                  required
                  minLength={5}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-ink-secondary mb-1">City</label>
                  <input
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">State</label>
                  <input
                    required
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.latitude}
                    onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={form.longitude}
                    onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Base Price (₹/kWh)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    required
                    value={form.price_per_kwh}
                    onChange={(e) => setForm({ ...form, price_per_kwh: e.target.value })}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Operating Hours</label>
                  <input
                    required
                    value={form.operating_hours}
                    onChange={(e) => setForm({ ...form, operating_hours: e.target.value })}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
              </div>
              <div>
                <label className="block text-ink-secondary mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                >
                  <option value="active">Active</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="offline">Offline</option>
                </select>
              </div>
              <div className="flex justify-end gap-2.5 pt-3 border-t border-line">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-line px-4 py-2 text-ink-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="rounded-xl bg-limevolt px-4 py-2 font-semibold text-midnight">
                  {saving ? 'Saving...' : 'Save Station'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Charging Station"
        message={`Delete "${deleteTarget?.name}" and all associated charger points? This action cannot be undone.`}
        confirmLabel="Delete Station"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
