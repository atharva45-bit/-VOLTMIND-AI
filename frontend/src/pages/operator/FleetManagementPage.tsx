import React, { useEffect, useState } from 'react';
import { AlertTriangle, BatteryCharging, IndianRupee, Plus, Trash2, Truck, Zap } from 'lucide-react';
import { PlotlyChart } from '../../components/PlotlyChart';
import {
  ConfirmDialog,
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
import type { Fleet, Vehicle } from '../../types';

export const FleetManagementPage: React.FC = () => {
  const { toast } = useToast();
  const [fleets, setFleets] = useState<Fleet[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createFleetOpen, setCreateFleetOpen] = useState(false);
  const [fleetName, setFleetName] = useState('');
  const [fleetRegion, setFleetRegion] = useState('Nashik Metro');
  const [fleetDesc, setFleetDesc] = useState('');

  const [assignFleetId, setAssignFleetId] = useState<number | null>(null);
  const [assignVehicleId, setAssignVehicleId] = useState<number | ''>('');
  const [driverName, setDriverName] = useState('');
  const [routeText, setRouteText] = useState('');
  const [opStatus, setOpStatus] = useState('on_duty');

  const [deleteTarget, setDeleteTarget] = useState<Fleet | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [flRes, vRes] = await Promise.all([
        api.get<Fleet[]>('/fleets'),
        api.get<Vehicle[]>('/vehicles'),
      ]);
      setFleets(flRes.data);
      setVehicles(vRes.data);
      if (vRes.data[0]) setAssignVehicleId(vRes.data[0].id);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load fleet management data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateFleet = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/fleets', {
        name: fleetName.trim(),
        region: fleetRegion.trim(),
        description: fleetDesc.trim() || null,
      });
      toast('Fleet created', 'success');
      setFleetName('');
      setFleetDesc('');
      setCreateFleetOpen(false);
      await loadData();
    } catch (err) {
      toast(extractApiError(err, 'Failed to create fleet.'), 'error');
    }
  };

  const handleAssignVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignFleetId || !assignVehicleId) return;
    try {
      await api.post(`/fleets/${assignFleetId}/vehicles`, {
        vehicle_id: Number(assignVehicleId),
        driver_name: driverName.trim() || null,
        assigned_route: routeText.trim() || null,
        operational_status: opStatus,
        utilization_pct: 75,
      });
      toast('Vehicle assigned to fleet', 'success');
      setAssignFleetId(null);
      setDriverName('');
      setRouteText('');
      await loadData();
    } catch (err) {
      toast(extractApiError(err, 'Could not assign vehicle.'), 'error');
    }
  };

  const handleDeleteFleet = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/fleets/${deleteTarget.id}`);
      toast(`Deleted fleet ${deleteTarget.name}`, 'info');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast(extractApiError(err, 'Could not delete fleet.'), 'error');
    }
  };

  const totalVehicles = fleets.reduce((acc, f) => acc + f.vehicle_count, 0);
  const totalEnergy = fleets.reduce((acc, f) => acc + f.total_energy_kwh, 0).toFixed(1);
  const totalExpenses = fleets.reduce((acc, f) => acc + f.total_charging_expense, 0).toFixed(2);
  const lowSocCount = fleets.reduce((acc, f) => acc + f.vehicles_needing_charge, 0);

  return (
    <div>
      <PageHeader
        title="Fleet Management"
        description="Manage commercial EV fleets, driver assignments, simulated battery levels, utilization, and charging expenses."
        breadcrumbs={[{ label: 'Operator', to: '/operator' }, { label: 'Fleet Management' }]}
        actions={
          <button
            onClick={() => setCreateFleetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-limevolt px-4 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover"
          >
            <Plus className="h-4 w-4" /> Create Fleet
          </button>
        }
      />

      <DemoBanner message="Fleet vehicle battery levels (SoC) and utilization percentages represent simulated operational telemetry." />

      {loading ? (
        <LoadingState label="Loading fleet operations..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard title="Active Fleets" value={fleets.length} subtitle={`${totalVehicles} assigned EVs`} icon={<Truck className="h-4 w-4" />} accent="cyan" />
            <KpiCard title="Fleet Energy" value={`${totalEnergy} kWh`} icon={<Zap className="h-4 w-4" />} accent="lime" />
            <KpiCard title="Charging Expenses" value={`₹${Number(totalExpenses).toLocaleString()}`} icon={<IndianRupee className="h-4 w-4" />} accent="neutral" />
            <KpiCard title="Need Charging (<=30%)" value={lowSocCount} subtitle="Low simulated SoC alert" icon={<AlertTriangle className="h-4 w-4" />} accent="amber" />
          </div>

          {fleets.length > 0 && (
            <div className="rounded-2xl border border-line bg-midnight-700 p-5">
              <h2 className="text-sm font-semibold text-ink-primary mb-2">Fleet Energy & Expense Comparison</h2>
              <PlotlyChart
                height={250}
                data={[
                  {
                    x: fleets.map((f) => f.name),
                    y: fleets.map((f) => f.total_energy_kwh),
                    type: 'bar',
                    name: 'Energy (kWh)',
                    marker: { color: '#B8F36B' },
                  },
                  {
                    x: fleets.map((f) => f.name),
                    y: fleets.map((f) => f.avg_utilization_pct),
                    type: 'bar',
                    name: 'Avg Utilization (%)',
                    marker: { color: '#53D5E8' },
                  },
                ]}
              />
            </div>
          )}

          {fleets.length === 0 ? (
            <EmptyState title="No fleets configured" description="Create a fleet to start tracking commercial EVs." />
          ) : (
            <div className="space-y-5">
              {fleets.map((fl) => (
                <div key={fl.id} className="rounded-2xl border border-line bg-midnight-700 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-base font-semibold text-ink-primary">{fl.name}</h3>
                        <StatusBadge status={fl.status} />
                      </div>
                      <p className="text-xs text-ink-secondary mt-1">
                        {fl.region} · Manager: {fl.manager_name || 'Assigned'} · {fl.vehicle_count} vehicles · Avg Utilization {fl.avg_utilization_pct}%
                      </p>
                      {fl.description && <p className="text-xs text-ink-muted mt-1">{fl.description}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setAssignFleetId(fl.id)}
                        className="rounded-xl border border-line bg-midnight-800 px-3 py-1.5 text-xs font-medium text-limevolt hover:border-limevolt"
                      >
                        + Assign Vehicle
                      </button>
                      <button
                        onClick={() => setDeleteTarget(fl)}
                        className="rounded-xl border border-line bg-midnight-800 p-2 text-ink-secondary hover:text-rose-400"
                        title="Delete fleet"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {fl.vehicles.length === 0 ? (
                    <p className="py-4 text-xs text-ink-muted">No vehicles assigned to this fleet yet.</p>
                  ) : (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-line text-ink-muted uppercase">
                            <th className="py-2 pr-4">Vehicle</th>
                            <th className="py-2 pr-4">Driver / Route</th>
                            <th className="py-2 pr-4">Simulated SoC</th>
                            <th className="py-2 pr-4">Est. Range</th>
                            <th className="py-2 pr-4">Utilization</th>
                            <th className="py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line-subtle">
                          {fl.vehicles.map((fv) => (
                            <tr key={fv.id}>
                              <td className="py-2.5 pr-4">
                                <p className="font-medium text-ink-primary">{fv.vehicle_name}</p>
                                <p className="font-mono text-[10px] text-ink-muted">{fv.registration_number}</p>
                              </td>
                              <td className="py-2.5 pr-4 text-ink-secondary">
                                <div>{fv.driver_name || 'Unassigned'}</div>
                                <div className="text-[11px] text-ink-muted">{fv.assigned_route || '—'}</div>
                              </td>
                              <td className="py-2.5 pr-4 font-mono">
                                <span className={`inline-flex items-center gap-1 ${fv.needs_charging ? 'text-amber-300 font-semibold' : 'text-limevolt'}`}>
                                  <BatteryCharging className="h-3.5 w-3.5" /> {fv.battery_percentage}%
                                </span>
                                {fv.needs_charging && (
                                  <span className="ml-1.5 text-[10px] text-amber-300">(Charge Req.)</span>
                                )}
                              </td>
                              <td className="py-2.5 pr-4 tabular-nums text-ink-secondary">{fv.estimated_range_km} km</td>
                              <td className="py-2.5 pr-4 tabular-nums text-cyantech">{fv.utilization_pct}%</td>
                              <td className="py-2.5"><StatusBadge status={fv.operational_status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {createFleetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreateFleet} className="w-full max-w-md rounded-2xl border border-line bg-midnight-700 p-6 shadow-panel space-y-4 text-xs">
            <h3 className="text-base font-semibold text-ink-primary">Create EV Fleet</h3>
            <div>
              <label className="block text-ink-secondary mb-1">Fleet Name</label>
              <input required value={fleetName} onChange={(e) => setFleetName(e.target.value)} className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary" />
            </div>
            <div>
              <label className="block text-ink-secondary mb-1">Region</label>
              <input required value={fleetRegion} onChange={(e) => setFleetRegion(e.target.value)} className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary" />
            </div>
            <div>
              <label className="block text-ink-secondary mb-1">Description</label>
              <input value={fleetDesc} onChange={(e) => setFleetDesc(e.target.value)} className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateFleetOpen(false)} className="rounded-xl border border-line px-4 py-2 text-ink-secondary">Cancel</button>
              <button type="submit" className="rounded-xl bg-limevolt px-4 py-2 font-semibold text-midnight">Create</button>
            </div>
          </form>
        </div>
      )}

      {assignFleetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form onSubmit={handleAssignVehicle} className="w-full max-w-md rounded-2xl border border-line bg-midnight-700 p-6 shadow-panel space-y-4 text-xs">
            <h3 className="text-base font-semibold text-ink-primary">Assign Vehicle to Fleet</h3>
            <div>
              <label className="block text-ink-secondary mb-1">Vehicle</label>
              <select value={assignVehicleId} onChange={(e) => setAssignVehicleId(Number(e.target.value))} className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary">
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.name} ({v.registration_number})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-ink-secondary mb-1">Driver Name</label>
              <input value={driverName} onChange={(e) => setDriverName(e.target.value)} className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary" />
            </div>
            <div>
              <label className="block text-ink-secondary mb-1">Assigned Route</label>
              <input value={routeText} onChange={(e) => setRouteText(e.target.value)} className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary" />
            </div>
            <div>
              <label className="block text-ink-secondary mb-1">Operational Status</label>
              <select value={opStatus} onChange={(e) => setOpStatus(e.target.value)} className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary">
                <option value="on_duty">On Duty</option>
                <option value="charging">Charging</option>
                <option value="idle">Idle</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAssignFleetId(null)} className="rounded-xl border border-line px-4 py-2 text-ink-secondary">Cancel</button>
              <button type="submit" className="rounded-xl bg-limevolt px-4 py-2 font-semibold text-midnight">Assign</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Fleet"
        message={`Delete fleet "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        onConfirm={handleDeleteFleet}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
