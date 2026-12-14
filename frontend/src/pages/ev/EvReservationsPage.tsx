import React, { useEffect, useState } from 'react';
import { CalendarCheck, XCircle } from 'lucide-react';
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
import type { Reservation } from '../../types';

export const EvReservationsPage: React.FC = () => {
  const { toast } = useToast();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [cancelTarget, setCancelTarget] = useState<Reservation | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadReservations = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<Reservation[]>('/reservations', {
        params: statusFilter !== 'all' ? { status: statusFilter } : undefined,
      });
      setReservations(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load reservations.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReservations();
  }, [statusFilter]);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.post(`/reservations/${cancelTarget.id}/cancel`, {
        reason: 'Cancelled by EV owner via portal',
      });
      toast(`Cancelled reservation ${cancelTarget.booking_code}`, 'info');
      setCancelTarget(null);
      await loadReservations();
    } catch (err) {
      toast(extractApiError(err, 'Could not cancel reservation.'), 'error');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="My Reservations"
        description="Track confirmed charger bookings, review estimated costs, or cancel eligible slots."
        breadcrumbs={[{ label: 'EV Portal', to: '/ev' }, { label: 'Reservations' }]}
        actions={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-line bg-midnight-700 px-3 py-2 text-xs text-ink-primary"
          >
            <option value="all">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        }
      />

      {loading ? (
        <LoadingState label="Loading reservations..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadReservations} />
      ) : reservations.length === 0 ? (
        <EmptyState
          title="No reservations found"
          description="Visit Find Chargers to reserve an available connector slot."
        />
      ) : (
        <div className="rounded-2xl border border-line bg-midnight-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-midnight-800/80 text-ink-muted uppercase">
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Station & Charger</th>
                  <th className="py-3 px-4">Vehicle</th>
                  <th className="py-3 px-4">Slot Window</th>
                  <th className="py-3 px-4">Est. Cost</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {reservations.map((r) => (
                  <tr key={r.id} className="hover:bg-midnight-800/40">
                    <td className="py-3 px-4 font-mono font-medium text-ink-primary">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarCheck className="h-3.5 w-3.5 text-limevolt" />
                        {r.booking_code}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-ink-primary">{r.station_name}</p>
                      <p className="text-[11px] text-ink-secondary">
                        {r.charger_code} · {r.connector_type}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-ink-secondary">{r.vehicle_name || '—'}</td>
                    <td className="py-3 px-4 text-ink-secondary tabular-nums">
                      <div>{new Date(r.start_time).toLocaleString()}</div>
                      <div className="text-[11px] text-ink-muted">
                        to {new Date(r.end_time).toLocaleTimeString()}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-ink-primary">₹{r.estimated_cost}</td>
                    <td className="py-3 px-4">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      {(r.status === 'confirmed' || r.status === 'pending') && (
                        <button
                          onClick={() => setCancelTarget(r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
                        >
                          <XCircle className="h-3 w-3" /> Cancel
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

      <ConfirmDialog
        open={!!cancelTarget}
        title="Cancel Reservation"
        message={`Cancel slot ${cancelTarget?.booking_code} at ${cancelTarget?.station_name}? This frees the charger window immediately.`}
        confirmLabel="Confirm Cancellation"
        loading={cancelling}
        onConfirm={handleCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
};
