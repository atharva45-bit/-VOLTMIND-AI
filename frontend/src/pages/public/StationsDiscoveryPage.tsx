import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  Clock,
  Filter,
  List,
  Map as MapIcon,
  MapPin,
  PlugZap,
  Search,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { StationMap } from '../../components/StationMap';
import { DemoBanner, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../services/api';
import type { ChargingStation, StationRecommendation, Vehicle } from '../../types';

export const StationsDiscoveryPage: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [selectedStation, setSelectedStation] = useState<ChargingStation | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('all');
  const [connectorType, setConnectorType] = useState('all');
  const [minSpeed, setMinSpeed] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');
  const [maxDistance, setMaxDistance] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);

  // AI Recommendations
  const [recs, setRecs] = useState<StationRecommendation[]>([]);
  const [recLoading, setRecLoading] = useState(false);

  // Reservation modal state
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingChargerId, setBookingChargerId] = useState<number>(0);
  const [bookingVehicleId, setBookingVehicleId] = useState<number | ''>('');
  const [bookingDate, setBookingDate] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().split('T')[0];
  });
  const [startHour, setStartHour] = useState('10:00');
  const [durationHours, setDurationHours] = useState('1');
  const [bookedWindows, setBookedWindows] = useState<{ booking_code: string; start_time: string; end_time: string }[]>([]);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const fetchStations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string | boolean | number> = { lat: 19.9975, lng: 73.7898 };
      if (search.trim()) params.search = search.trim();
      if (city !== 'all') params.city = city;
      if (connectorType !== 'all') params.connector_type = connectorType;
      if (minSpeed) params.min_speed_kw = Number(minSpeed);
      if (maxPrice) params.max_price = Number(maxPrice);
      if (minRating) params.min_rating = Number(minRating);
      if (maxDistance) params.max_distance_km = Number(maxDistance);
      if (availableOnly) params.available_only = true;

      const res = await api.get<ChargingStation[]>('/stations', { params });
      setStations(res.data);
      if (res.data.length > 0 && !selectedStation) {
        setSelectedStation(res.data[0]);
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to load charging stations.'));
    } finally {
      setLoading(false);
    }
  }, [search, city, connectorType, minSpeed, maxPrice, minRating, maxDistance, availableOnly]);

  const fetchRecommendations = useCallback(async () => {
    setRecLoading(true);
    try {
      const res = await api.post<{ recommendations: StationRecommendation[] }>('/recommendations', {
        latitude: 19.9975,
        longitude: 73.7898,
        connector_type: connectorType !== 'all' ? connectorType : null,
        min_power_kw: minSpeed ? Number(minSpeed) : null,
        max_price_per_kwh: maxPrice ? Number(maxPrice) : null,
        energy_needed_kwh: 25,
        top_k: 4,
      });
      setRecs(res.data.recommendations);
    } catch {
      // non-blocking
    } finally {
      setRecLoading(false);
    }
  }, [connectorType, minSpeed, maxPrice]);

  useEffect(() => {
    fetchStations();
    fetchRecommendations();
  }, [fetchStations, fetchRecommendations]);

  useEffect(() => {
    if (isAuthenticated) {
      api
        .get<Vehicle[]>('/vehicles')
        .then((res) => {
          setVehicles(res.data);
          const active = res.data.find((v) => v.is_active_vehicle) || res.data[0];
          if (active) setBookingVehicleId(active.id);
        })
        .catch(() => {});
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (bookingOpen && bookingChargerId && bookingDate) {
      api
        .get<{ booked_windows: { booking_code: string; start_time: string; end_time: string }[] }>('/reservations/slots', {
          params: { charger_id: bookingChargerId, date: bookingDate },
        })
        .then((r) => setBookedWindows(r.data.booked_windows))
        .catch(() => setBookedWindows([]));
    }
  }, [bookingOpen, bookingChargerId, bookingDate]);

  const openBooking = (st: ChargingStation, chargerId?: number) => {
    if (!isAuthenticated) {
      toast('Please sign in to reserve a charging slot.', 'info');
      navigate('/login');
      return;
    }
    const preferred =
      chargerId ||
      st.chargers.find((c) => c.status === 'available')?.id ||
      st.chargers[0]?.id ||
      0;
    setSelectedStation(st);
    setBookingChargerId(preferred);
    setBookingOpen(true);
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStation || !bookingChargerId) return;
    setBookingSubmitting(true);
    try {
      const startIso = new Date(`${bookingDate}T${startHour}:00Z`).toISOString();
      const endDate = new Date(new Date(`${bookingDate}T${startHour}:00Z`).getTime() + Number(durationHours) * 3600000);
      const res = await api.post('/reservations', {
        station_id: selectedStation.id,
        charger_id: bookingChargerId,
        vehicle_id: bookingVehicleId || null,
        start_time: startIso,
        end_time: endDate.toISOString(),
        estimated_energy_kwh: 25,
      });
      toast(`Reservation ${res.data.booking_code} confirmed`, 'success');
      setBookingOpen(false);
    } catch (err) {
      toast(extractApiError(err, 'Could not complete reservation.'), 'error');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const selectedChargerObj = selectedStation?.chargers.find((c) => c.id === bookingChargerId);
  const estCost = selectedChargerObj ? (25 * selectedChargerObj.price_per_kwh).toFixed(2) : '0.00';

  return (
    <div className={embedded ? '' : 'mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8'}>
      <PageHeader
        title="Charging Station Discovery"
        description="Interactive OpenStreetMap explorer with multi-criteria filters and weighted AI station recommendations."
        actions={
          <div className="inline-flex rounded-xl border border-line bg-midnight-800 p-1">
            <button
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'map' ? 'bg-limevolt text-midnight' : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" /> Map View
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'list' ? 'bg-limevolt text-midnight' : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <List className="h-3.5 w-3.5" /> List View
            </button>
          </div>
        }
      />

      <DemoBanner message="Station availability, pricing, and ratings shown here represent seeded demonstration data around Nashik and Maharashtra corridors (not live external OCPP feeds)." />

      {/* Search & Filter Bar */}
      <div className="mb-6 rounded-2xl border border-line bg-midnight-700 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2 relative">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search station name or street..."
              className="w-full rounded-xl border border-line bg-midnight-800 pl-9 pr-3 py-2 text-xs text-ink-primary focus:border-limevolt focus:outline-none"
            />
          </div>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-xs text-ink-primary focus:border-limevolt focus:outline-none"
          >
            <option value="all">All Cities</option>
            <option value="Nashik">Nashik</option>
            <option value="Igatpuri">Igatpuri</option>
            <option value="Sinnar">Sinnar</option>
            <option value="Pune">Pune</option>
            <option value="Mumbai">Mumbai</option>
          </select>
          <select
            value={connectorType}
            onChange={(e) => setConnectorType(e.target.value)}
            className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-xs text-ink-primary focus:border-limevolt focus:outline-none"
          >
            <option value="all">All Connectors</option>
            <option value="CCS2">CCS2</option>
            <option value="Type 2">Type 2</option>
            <option value="CHAdeMO">CHAdeMO</option>
          </select>
          <select
            value={minSpeed}
            onChange={(e) => setMinSpeed(e.target.value)}
            className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-xs text-ink-primary focus:border-limevolt focus:outline-none"
          >
            <option value="">Any Speed</option>
            <option value="22">22+ kW</option>
            <option value="50">50+ kW</option>
            <option value="60">60+ kW</option>
            <option value="120">120 kW Ultra-Fast</option>
          </select>
          <select
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-xs text-ink-primary focus:border-limevolt focus:outline-none"
          >
            <option value="">Any Tariff</option>
            <option value="15">Up to ₹15/kWh</option>
            <option value="17">Up to ₹17/kWh</option>
            <option value="20">Up to ₹20/kWh</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line-subtle text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="rounded border-line bg-midnight-800 text-limevolt"
              />
              Available chargers only
            </label>
            <div className="flex items-center gap-2">
              <span className="text-ink-muted">Max Distance (km):</span>
              <input
                type="number"
                min={1}
                placeholder="Any"
                value={maxDistance}
                onChange={(e) => setMaxDistance(e.target.value)}
                className="w-20 rounded-lg border border-line bg-midnight-800 px-2 py-1 text-xs text-ink-primary"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-ink-muted">Min Rating:</span>
              <input
                type="number"
                step="0.1"
                min="0"
                max="5"
                placeholder="e.g. 4.5"
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                className="w-20 rounded-lg border border-line bg-midnight-800 px-2 py-1 text-xs text-ink-primary"
              />
            </div>
          </div>
          <span className="text-ink-muted flex items-center gap-1">
            <Filter className="h-3.5 w-3.5" /> {stations.length} station(s) matched
          </span>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading charging hubs..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchStations} />
      ) : stations.length === 0 ? (
        <EmptyState
          title="No charging stations match your filters"
          description="Try clearing connector, speed, or distance constraints to see more hubs."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Map or List main column */}
          <div className="lg:col-span-8 space-y-5">
            {viewMode === 'map' ? (
              <StationMap
                stations={stations}
                selectedStationId={selectedStation?.id}
                onSelectStation={(st) => setSelectedStation(st)}
                center={
                  selectedStation
                    ? [selectedStation.latitude, selectedStation.longitude]
                    : [19.9975, 73.7898]
                }
                zoom={selectedStation ? 12 : 11}
                heightClass="h-[460px]"
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {stations.map((st) => (
                  <div
                    key={st.id}
                    onClick={() => setSelectedStation(st)}
                    className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                      selectedStation?.id === st.id
                        ? 'border-limevolt bg-midnight-700'
                        : 'border-line bg-midnight-700/70 hover:border-line/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-ink-primary">{st.name}</h3>
                        <p className="text-xs text-ink-secondary mt-0.5">{st.city}, {st.state}</p>
                      </div>
                      <StatusBadge status={st.status} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                      <span className="text-limevolt font-medium tabular-nums">
                        {st.available_chargers}/{st.total_chargers} free
                      </span>
                      <span className="tabular-nums">Max {st.max_speed_kw} kW</span>
                      <span className="font-mono text-ink-primary">₹{st.price_per_kwh}/kWh</span>
                      {st.distance_km !== null && <span>{st.distance_km} km</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* AI Weighted Recommendations */}
            <div className="rounded-2xl border border-line bg-midnight-700 p-5">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-limevolt" />
                  <h2 className="text-sm font-semibold text-ink-primary">
                    AI Smart Station Recommendations
                  </h2>
                </div>
                <span className="text-[11px] text-ink-muted">
                  Weighted availability · distance · tariff · speed · compatibility
                </span>
              </div>

              {recLoading ? (
                <p className="text-xs text-ink-secondary">Evaluating station scores...</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {recs.map((rec) => (
                    <div
                      key={rec.station_id}
                      className="rounded-xl border border-line bg-midnight-800 p-3.5 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono text-cyantech">Rank #{rec.rank}</span>
                          <span className="rounded-md bg-limevolt/15 px-2 py-0.5 text-xs font-semibold text-limevolt tabular-nums">
                            Score {rec.recommendation_score}/100
                          </span>
                        </div>
                        <h4 className="mt-1.5 text-sm font-semibold text-ink-primary">{rec.station_name}</h4>
                        <p className="text-[11px] text-ink-secondary mt-0.5">
                          {rec.distance_km} km · ₹{rec.price_per_kwh}/kWh · ~{rec.estimated_charging_minutes} min est.
                        </p>
                        <ul className="mt-2 space-y-1">
                          {rec.reasons.slice(0, 2).map((reason) => (
                            <li key={reason} className="text-[11px] text-ink-secondary flex items-start gap-1.5">
                              <span className="text-limevolt mt-0.5">•</span>
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        onClick={() => {
                          const found = stations.find((s) => s.id === rec.station_id);
                          if (found) openBooking(found);
                        }}
                        className="mt-3 w-full rounded-lg border border-line bg-midnight-700 py-1.5 text-xs font-medium text-ink-primary hover:border-limevolt hover:text-limevolt transition-colors"
                      >
                        Select & Reserve
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Station Details Panel */}
          <div className="lg:col-span-4">
            {selectedStation ? (
              <div className="rounded-2xl border border-line bg-midnight-700 p-5 sticky top-20 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-wider text-cyantech">
                      Station Details (Demo)
                    </span>
                    <h2 className="mt-1 text-lg font-semibold text-ink-primary">{selectedStation.name}</h2>
                    <p className="mt-0.5 text-xs text-ink-secondary flex items-start gap-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-ink-muted" />
                      {selectedStation.address}, {selectedStation.city}
                    </p>
                  </div>
                  <StatusBadge status={selectedStation.status} />
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border border-line bg-midnight-800 p-2.5">
                    <p className="text-[10px] text-ink-muted uppercase">Available</p>
                    <p className="mt-0.5 text-sm font-semibold text-limevolt tabular-nums">
                      {selectedStation.available_chargers}/{selectedStation.total_chargers}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-midnight-800 p-2.5">
                    <p className="text-[10px] text-ink-muted uppercase">Tariff</p>
                    <p className="mt-0.5 text-sm font-semibold text-ink-primary tabular-nums">
                      ₹{selectedStation.price_per_kwh}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-midnight-800 p-2.5">
                    <p className="text-[10px] text-ink-muted uppercase">Rating</p>
                    <p className="mt-0.5 text-sm font-semibold text-amber-300 inline-flex items-center gap-1 tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-amber-300" /> {selectedStation.rating}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-ink-secondary border-y border-line py-2.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-ink-muted" /> {selectedStation.operating_hours}
                  </span>
                  {selectedStation.distance_km !== null && (
                    <span className="font-mono">{selectedStation.distance_km} km away</span>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary mb-2.5">
                    Chargers at this Hub
                  </h3>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {selectedStation.chargers.map((ch) => (
                      <div
                        key={ch.id}
                        className="flex items-center justify-between rounded-xl border border-line bg-midnight-800 p-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <PlugZap className="h-3.5 w-3.5 text-cyantech" />
                            <span className="font-semibold text-ink-primary">{ch.charger_code}</span>
                            <span className="text-ink-muted">{ch.connector_type}</span>
                          </div>
                          <p className="mt-1 text-[11px] text-ink-secondary tabular-nums">
                            {ch.max_power_kw} kW · ₹{ch.price_per_kwh}/kWh
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1.5">
                          <StatusBadge status={ch.status} />
                          {ch.status === 'available' && (
                            <button
                              onClick={() => openBooking(selectedStation, ch.id)}
                              className="text-[11px] font-medium text-limevolt hover:underline"
                            >
                              Book Slot
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => openBooking(selectedStation)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-limevolt py-2.5 text-xs font-semibold text-midnight hover:bg-limevolt-hover transition-colors"
                >
                  <CalendarCheck className="h-4 w-4" /> Reserve Charging Slot
                </button>
              </div>
            ) : (
              <EmptyState title="Select a station" description="Click any station marker or card to view charger specs." />
            )}
          </div>
        </div>
      )}

      {/* Reservation Modal */}
      {bookingOpen && selectedStation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-line bg-midnight-700 p-6 shadow-panel">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-ink-primary">Reserve Charging Slot</h3>
                <p className="text-xs text-ink-secondary mt-0.5">{selectedStation.name}</p>
              </div>
              <button onClick={() => setBookingOpen(false)} className="text-xs text-ink-muted hover:text-ink-primary">
                Close
              </button>
            </div>

            <form onSubmit={handleConfirmBooking} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Charger Bay</label>
                <select
                  value={bookingChargerId}
                  onChange={(e) => setBookingChargerId(Number(e.target.value))}
                  className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-xs text-ink-primary"
                >
                  {selectedStation.chargers.map((ch) => (
                    <option key={ch.id} value={ch.id} disabled={ch.status === 'maintenance' || ch.status === 'offline'}>
                      {ch.charger_code} · {ch.connector_type} ({ch.max_power_kw} kW) — ₹{ch.price_per_kwh}/kWh [{ch.status}]
                    </option>
                  ))}
                </select>
              </div>

              {vehicles.length > 0 ? (
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Vehicle</label>
                  <select
                    value={bookingVehicleId}
                    onChange={(e) => setBookingVehicleId(Number(e.target.value))}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-xs text-ink-primary"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.registration_number} · {v.connector_type})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="rounded-xl border border-line bg-midnight-800 px-3 py-2 text-xs text-ink-secondary">
                  No vehicle registered yet — <Link to="/ev/vehicles" className="text-limevolt underline">add one</Link> or book without vehicle.
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Date</label>
                  <input
                    type="date"
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-2.5 py-2 text-xs text-ink-primary"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Start (UTC)</label>
                  <input
                    type="time"
                    value={startHour}
                    onChange={(e) => setStartHour(e.target.value)}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-2.5 py-2 text-xs text-ink-primary"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Duration (hrs)</label>
                  <select
                    value={durationHours}
                    onChange={(e) => setDurationHours(e.target.value)}
                    className="w-full rounded-xl border border-line bg-midnight-800 px-2.5 py-2 text-xs text-ink-primary"
                  >
                    <option value="0.5">0.5 hr</option>
                    <option value="1">1 hr</option>
                    <option value="2">2 hrs</option>
                    <option value="3">3 hrs</option>
                  </select>
                </div>
              </div>

              {bookedWindows.length > 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-[11px] text-amber-200">
                  <p className="font-medium">Existing reservations on this date:</p>
                  <ul className="mt-1 space-y-0.5 font-mono">
                    {bookedWindows.map((w) => (
                      <li key={w.booking_code}>
                        {w.booking_code}: {w.start_time.slice(11, 16)}–{w.end_time.slice(11, 16)} UTC
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-xl border border-line bg-midnight-800 p-3 flex items-center justify-between text-xs">
                <div>
                  <p className="text-ink-secondary">Estimated Cost (25 kWh demo session)</p>
                  <p className="text-[11px] text-ink-muted">No payment gateway charged — reservation ledger only</p>
                </div>
                <span className="text-base font-semibold text-limevolt font-mono">₹{estCost}</span>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingOpen(false)}
                  className="rounded-xl border border-line bg-midnight-800 px-4 py-2 text-xs font-medium text-ink-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-limevolt px-4 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover disabled:opacity-60"
                >
                  <Zap className="h-3.5 w-3.5" />
                  {bookingSubmitting ? 'Confirming...' : 'Confirm Reservation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
