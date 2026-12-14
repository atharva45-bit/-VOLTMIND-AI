import React, { useEffect, useState } from 'react';
import { BatteryCharging, Car, Check, Edit2, Plus, Trash2 } from 'lucide-react';
import {
  ConfirmDialog,
  DemoBanner,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../services/api';
import type { Vehicle } from '../../types';

const EMPTY_FORM = {
  name: '',
  manufacturer: '',
  model: '',
  battery_capacity_kwh: '40.5',
  battery_percentage: '75',
  energy_consumption_kwh_per_100km: '14.5',
  connector_type: 'CCS2',
  max_charging_speed_kw: '50',
  registration_number: '',
  is_active_vehicle: false,
};

export const VehiclesPage: React.FC = () => {
  const { toast } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Vehicle | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadVehicles = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<Vehicle[]>('/vehicles');
      setVehicles(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load vehicles.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVehicles();
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (v: Vehicle) => {
    setEditingId(v.id);
    setForm({
      name: v.name,
      manufacturer: v.manufacturer,
      model: v.model,
      battery_capacity_kwh: String(v.battery_capacity_kwh),
      battery_percentage: String(v.battery_percentage),
      energy_consumption_kwh_per_100km: String(v.energy_consumption_kwh_per_100km),
      connector_type: v.connector_type,
      max_charging_speed_kw: String(v.max_charging_speed_kw),
      registration_number: v.registration_number,
      is_active_vehicle: v.is_active_vehicle,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        manufacturer: form.manufacturer.trim(),
        model: form.model.trim(),
        battery_capacity_kwh: Number(form.battery_capacity_kwh),
        battery_percentage: Number(form.battery_percentage),
        energy_consumption_kwh_per_100km: Number(form.energy_consumption_kwh_per_100km),
        connector_type: form.connector_type,
        max_charging_speed_kw: Number(form.max_charging_speed_kw),
        registration_number: form.registration_number.trim(),
        is_active_vehicle: form.is_active_vehicle,
      };
      if (editingId) {
        await api.put(`/vehicles/${editingId}`, payload);
        toast('Vehicle updated', 'success');
      } else {
        await api.post('/vehicles', payload);
        toast('Vehicle added to garage', 'success');
      }
      setModalOpen(false);
      await loadVehicles();
    } catch (err) {
      toast(extractApiError(err, 'Could not save vehicle.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleActivate = async (id: number) => {
    try {
      await api.post(`/vehicles/${id}/activate`);
      toast('Active vehicle updated', 'success');
      await loadVehicles();
    } catch (err) {
      toast(extractApiError(err, 'Failed to activate vehicle.'), 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/vehicles/${deleteTarget.id}`);
      toast(`Removed ${deleteTarget.name}`, 'info');
      setDeleteTarget(null);
      await loadVehicles();
    } catch (err) {
      toast(extractApiError(err, 'Failed to delete vehicle.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="My Vehicles"
        description="Manage your registered EVs, battery capacities, connector standards, and active driving profile."
        breadcrumbs={[{ label: 'EV Portal', to: '/ev' }, { label: 'My Vehicles' }]}
        actions={
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-limevolt px-4 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover transition-colors"
          >
            <Plus className="h-4 w-4" /> Add Vehicle
          </button>
        }
      />

      <DemoBanner message="Vehicle battery percentage values are user-editable simulated readings for range and route estimation." />

      {loading ? (
        <LoadingState label="Loading your garage..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadVehicles} />
      ) : vehicles.length === 0 ? (
        <EmptyState
          title="No vehicles registered"
          description="Add your first electric vehicle to unlock range prediction and connector matching."
          action={
            <button
              onClick={openAdd}
              className="rounded-xl bg-limevolt px-4 py-2 text-xs font-semibold text-midnight"
            >
              Add Vehicle
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((v) => (
            <div
              key={v.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between transition-colors ${
                v.is_active_vehicle
                  ? 'border-limevolt/60 bg-midnight-700'
                  : 'border-line bg-midnight-700/75'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-midnight-800 border border-line flex items-center justify-center text-cyantech">
                      <Car className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-ink-primary">{v.name}</h3>
                      <p className="text-xs text-ink-secondary">
                        {v.manufacturer} {v.model}
                      </p>
                    </div>
                  </div>
                  {v.is_active_vehicle && (
                    <span className="rounded-md bg-limevolt/15 border border-limevolt/30 px-2 py-0.5 text-[10px] font-semibold text-limevolt">
                      Active EV
                    </span>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-line bg-midnight-800 p-2.5">
                    <span className="text-[10px] text-ink-muted uppercase">Simulated SoC</span>
                    <p className="mt-0.5 font-semibold text-limevolt flex items-center gap-1 tabular-nums">
                      <BatteryCharging className="h-3.5 w-3.5" /> {v.battery_percentage}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-midnight-800 p-2.5">
                    <span className="text-[10px] text-ink-muted uppercase">Est. Range</span>
                    <p className="mt-0.5 font-semibold text-ink-primary tabular-nums">
                      {v.estimated_range_km} km
                    </p>
                  </div>
                </div>

                <dl className="mt-4 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">Registration</dt>
                    <dd className="font-mono text-ink-primary">{v.registration_number}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">Battery Capacity</dt>
                    <dd className="tabular-nums text-ink-secondary">{v.battery_capacity_kwh} kWh</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">Consumption</dt>
                    <dd className="tabular-nums text-ink-secondary">{v.energy_consumption_kwh_per_100km} kWh/100km</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">Connector / Max DC</dt>
                    <dd className="text-cyantech font-medium">
                      {v.connector_type} · {v.max_charging_speed_kw} kW
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 pt-3.5 border-t border-line flex items-center justify-between gap-2">
                {!v.is_active_vehicle ? (
                  <button
                    onClick={() => handleActivate(v.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-midnight-800 px-3 py-1.5 text-xs font-medium text-ink-primary hover:border-limevolt hover:text-limevolt transition-colors"
                  >
                    <Check className="h-3.5 w-3.5" /> Set Active
                  </button>
                ) : (
                  <span className="text-[11px] text-ink-muted">Selected for route & recs</span>
                )}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEdit(v)}
                    className="rounded-lg border border-line bg-midnight-800 p-1.5 text-ink-secondary hover:text-ink-primary"
                    title="Edit vehicle"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(v)}
                    className="rounded-lg border border-line bg-midnight-800 p-1.5 text-ink-secondary hover:text-rose-400"
                    title="Delete vehicle"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl border border-line bg-midnight-700 p-6 shadow-panel max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-semibold text-ink-primary">
              {editingId ? 'Edit Electric Vehicle' : 'Register New EV'}
            </h3>
            <form onSubmit={handleSave} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-ink-secondary mb-1">Vehicle Nickname</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Daily Commuter Nexon"
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Registration Identifier</label>
                  <input
                    required
                    value={form.registration_number}
                    onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
                    placeholder="MH-15-EV-4021"
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary uppercase"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Manufacturer</label>
                  <input
                    required
                    value={form.manufacturer}
                    onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                    placeholder="Tata Motors"
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Model</label>
                  <input
                    required
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    placeholder="Nexon EV Max"
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Battery Capacity (kWh)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="5"
                    max="300"
                    required
                    value={form.battery_capacity_kwh}
                    onChange={(e) => setForm({ ...form, battery_capacity_kwh: e.target.value })}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Current Battery % (Simulated)</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="100"
                    required
                    value={form.battery_percentage}
                    onChange={(e) => setForm({ ...form, battery_percentage: e.target.value })}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Consumption (kWh / 100 km)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="5"
                    max="80"
                    required
                    value={form.energy_consumption_kwh_per_100km}
                    onChange={(e) =>
                      setForm({ ...form, energy_consumption_kwh_per_100km: e.target.value })
                    }
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
                <div>
                  <label className="block text-ink-secondary mb-1">Max Charging Speed (kW)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="500"
                    required
                    value={form.max_charging_speed_kw}
                    onChange={(e) => setForm({ ...form, max_charging_speed_kw: e.target.value })}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-ink-secondary mb-1">Connector Type</label>
                <select
                  value={form.connector_type}
                  onChange={(e) => setForm({ ...form, connector_type: e.target.value })}
                  className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
                >
                  <option value="CCS2">CCS2</option>
                  <option value="Type 2">Type 2</option>
                  <option value="CHAdeMO">CHAdeMO</option>
                  <option value="GB/T">GB/T</option>
                </select>
              </div>

              <label className="inline-flex items-center gap-2 text-ink-secondary pt-1">
                <input
                  type="checkbox"
                  checked={form.is_active_vehicle}
                  onChange={(e) => setForm({ ...form, is_active_vehicle: e.target.checked })}
                />
                Set as active vehicle
              </label>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-line bg-midnight-800 px-4 py-2 text-ink-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-limevolt px-4 py-2 font-semibold text-midnight hover:bg-limevolt-hover disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Vehicle"
        message={`Remove "${deleteTarget?.name}" (${deleteTarget?.registration_number}) from your garage?`}
        confirmLabel="Delete Vehicle"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
