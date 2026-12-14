export type RoleName = 'ev_user' | 'station_operator' | 'fleet_manager' | 'admin';

export interface Role {
  id: number;
  name: RoleName;
  description: string;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone?: string | null;
  is_active: boolean;
  role: Role;
  created_at: string;
}

export interface Vehicle {
  id: number;
  user_id: number;
  name: string;
  manufacturer: string;
  model: string;
  battery_capacity_kwh: number;
  battery_percentage: number;
  energy_consumption_kwh_per_100km: number;
  connector_type: string;
  max_charging_speed_kw: number;
  registration_number: string;
  is_active_vehicle: boolean;
  estimated_range_km: number;
  available_energy_kwh: number;
  is_simulated_battery: boolean;
  created_at: string;
}

export interface Charger {
  id: number;
  station_id: number;
  charger_code: string;
  connector_type: string;
  max_power_kw: number;
  price_per_kwh: number;
  status: 'available' | 'occupied' | 'maintenance' | 'offline';
  created_at: string;
}

export interface ChargingStation {
  id: number;
  operator_id?: number | null;
  name: string;
  address: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  operating_hours: string;
  status: 'active' | 'maintenance' | 'offline';
  rating: number;
  price_per_kwh: number;
  is_demo_data: boolean;
  total_chargers: number;
  available_chargers: number;
  max_speed_kw: number;
  connector_types: string[];
  distance_km?: number | null;
  chargers: Charger[];
  created_at: string;
}

export interface Reservation {
  id: number;
  booking_code: string;
  user_id: number;
  user_name?: string | null;
  user_email?: string | null;
  station_id: number;
  station_name?: string | null;
  charger_id: number;
  charger_code?: string | null;
  connector_type?: string | null;
  vehicle_id?: number | null;
  vehicle_name?: string | null;
  start_time: string;
  end_time: string;
  estimated_cost: number;
  status: 'confirmed' | 'pending' | 'completed' | 'cancelled';
  cancellation_reason?: string | null;
  created_at: string;
}

export interface ChargingSession {
  id: number;
  session_code: string;
  user_id?: number | null;
  station_id: number;
  station_name?: string | null;
  charger_id: number;
  charger_code?: string | null;
  vehicle_id?: number | null;
  vehicle_name?: string | null;
  fleet_id?: number | null;
  reservation_id?: number | null;
  start_time: string;
  end_time?: string | null;
  energy_consumed_kwh: number;
  duration_minutes: number;
  avg_power_kw: number;
  total_cost: number;
  status: 'active' | 'completed' | 'interrupted';
  is_simulated: boolean;
  created_at: string;
}

export interface FleetVehicle {
  id: number;
  fleet_id: number;
  vehicle_id: number;
  vehicle_name: string;
  registration_number: string;
  battery_percentage: number;
  estimated_range_km: number;
  connector_type: string;
  driver_name?: string | null;
  assigned_route?: string | null;
  operational_status: string;
  utilization_pct: number;
  needs_charging: boolean;
}

export interface Fleet {
  id: number;
  name: string;
  manager_id?: number | null;
  manager_name?: string | null;
  description?: string | null;
  region: string;
  status: string;
  vehicle_count: number;
  total_energy_kwh: number;
  total_charging_expense: number;
  avg_utilization_pct: number;
  vehicles_needing_charge: number;
  vehicles: FleetVehicle[];
  created_at: string;
}

export interface StationRecommendation {
  rank: number;
  station_id: number;
  station_name: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  distance_km: number;
  price_per_kwh: number;
  available_chargers: number;
  total_chargers: number;
  max_power_kw: number;
  connector_types: string[];
  rating: number;
  estimated_charging_minutes: number;
  estimated_cost_inr: number;
  recommendation_score: number;
  component_scores: {
    availability: number;
    distance: number;
    price: number;
    speed: number;
    compatibility: number;
  };
  reasons: string[];
  is_demo_data: boolean;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  category: string;
  is_read: boolean;
  created_at: string;
}
