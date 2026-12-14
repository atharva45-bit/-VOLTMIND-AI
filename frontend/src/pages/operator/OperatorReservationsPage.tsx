import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Search, XCircle } from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../services/api';
import type { Reservation } from '../../types';

export const OperatorReservationsPage: React.FC = () => {
  const { toast } = useToast();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [cancelModal, setCancelModal] = useState<Reservation | null>(null);
  const [cancelReason, setCancelReason] = useState('Scheduled bay maintenance');

  const loadReservations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<Reservation[]>('/reservations', {
        params: {
          ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        },
      });
      setReservations(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load bookings.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadReservations();
  }, [loadReservations]);

  const handleConfirm = async (id: number, code: string) => {
    try {
      await api.post(`/reservations/${id}/confirm`);
      toast(`Reservation ${code} confirmed`, 'success');
      await loadReservations();
    } catch (err) {
      toast(extractApiError(err, 'Could not confirm booking.'), 'error');
    }
  };

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelModal) return;
    try {
      await api.post(`/reservations/${cancelModal.id}/cancel`, { reason: cancelReason });
      toast(`Cancelled ${cancelModal.booking_code}`, 'info');
      setCancelModal(null);
      await loadReservations();
    } catch (err) {
      toast(extractApiError(err, 'Could not cancel booking.'), 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Reservation Management"
        description="Review customer bookings across all stations, confirm eligible pending requests, or cancel with a recorded reason."
        breadcrumbs={[{ label: 'Operator', to: '/operator' }, { label: 'Reservations' }]}
      />

      <div className="mb-5 flex flex-wrap items-center gap-3 text-xs">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-3.5 w-3.5 text-ink-muted absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search booking ID, customer, station..."
            className="w-full rounded-xl border border-line bg-midnight-700 pl-8 pr-3 py-2 text-ink-primary"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-line bg-midnight-700 px-3 py-2 text-ink-primary"
        >
          <option value="all">All Statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <LoadingState label="Loading reservations..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadReservations} />
      ) : reservations.length === 0 ? (
        <EmptyState title="No matching reservations" description="Try adjusting your status or search filter." />
      ) : (
        <div className="rounded-2xl border border-line bg-midnight-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-midnight-800/80 text-ink-muted uppercase">
                  <th className="py-3 px-4">Booking</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Station & Charger</th>
                  <th className="py-3 px-4">Window</th>
                  <th className="py-3 px-4">Est. Cost</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {reservations.map((r) => (
                  <tr key={r.id} className="hover:bg-midnight-800/40">
                    <td className="py-3 px-4 font-mono font-semibold text-ink-primary">{r.booking_code}</td>
                    <td className="py-3 px-4">
                      <p className="text-ink-primary font-medium">{r.user_name}</p>
                      <p className="text-[11px] text-ink-muted">{r.user_email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-ink-primary">{r.station_name}</p>
                      <p className="text-[11px] text-ink-secondary">{r.charger_code} · {r.connector_type}</p>
                    </td>
                    <td className="py-3 px-4 text-ink-secondary tabular-nums">
                      {new Date(r.start_time).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-ink-primary">₹{r.estimated_cost}</td>
                    <td className="py-3 px-4">
                      <StatusBadge status={r.status} />
                      {r.cancellation_reason && (
                        <p className="mt-1 text-[10px] text-ink-muted">{r.cancellation_reason}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {r.status === 'pending' && (
                          <button
                            onClick={() => handleConfirm(r.id, r.booking_code)}
                            className="inline-flex items-center gap-1 rounded-lg bg-limevolt/15 border border-limevolt/30 px-2.5 py-1 text-[11px] font-medium text-limevolt hover:bg-limevolt/25"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Confirm
                          </button>
                        )}
                        {(r.status === 'pending' || r.status === 'confirmed') && (
                          <button
                            onClick={() => setCancelModal(r)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 border border-rose-500/30 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
                          >
                            <XCircle className="h-3 w-3" /> Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {cancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form onSubmit={handleCancel} className="w-full max-w-md rounded-2xl border border-line bg-midnight-700 p-6 shadow-panel space-y-4 text-xs">
            <h3 className="text-base font-semibold text-ink-primary">Cancel Reservation {cancelModal.booking_code}</h3>
            <div>
              <label className="block text-ink-secondary mb-1">Cancellation Reason</label>
              <input
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCancelModal(null)} className="rounded-xl border border-line px-4 py-2 text-ink-secondary">
                Back
              </button>
              <button type="submit" className="rounded-xl bg-rose-500 px-4 py-2 font-semibold text-white">
                Cancel Booking
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
