import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BatteryCharging,
  Bell,
  BrainCircuit,
  CalendarCheck,
  Car,
  Compass,
  Cpu,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PlugZap,
  Settings,
  Truck,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { NotificationItem } from '../types';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  end?: boolean;
}

export const DashboardLayout: React.FC<{ portal: 'ev' | 'operator' }> = ({ portal }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    api
      .get<NotificationItem[]>('/users/notifications')
      .then((r) => setNotifications(r.data))
      .catch(() => {});
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markRead = async (id: number) => {
    try {
      await api.post(`/users/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {
      // ignore
    }
  };

  const evNav: NavItem[] = [
    { label: 'Overview', to: '/ev', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { label: 'Find Chargers', to: '/ev/stations', icon: <MapPin className="h-4 w-4" /> },
    { label: 'Route Planner', to: '/ev/route-planner', icon: <Compass className="h-4 w-4" /> },
    { label: 'My Vehicles', to: '/ev/vehicles', icon: <Car className="h-4 w-4" /> },
    { label: 'Reservations', to: '/ev/reservations', icon: <CalendarCheck className="h-4 w-4" /> },
    { label: 'Charging History', to: '/ev/history', icon: <History className="h-4 w-4" /> },
    { label: 'Battery Insights', to: '/ev/battery', icon: <BatteryCharging className="h-4 w-4" /> },
    { label: 'Settings', to: '/ev/settings', icon: <Settings className="h-4 w-4" /> },
  ];

  const operatorNav: NavItem[] = [
    { label: 'Overview', to: '/operator', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { label: 'Stations', to: '/operator/stations', icon: <MapPin className="h-4 w-4" /> },
    { label: 'Chargers', to: '/operator/chargers', icon: <PlugZap className="h-4 w-4" /> },
    { label: 'Reservations', to: '/operator/reservations', icon: <CalendarCheck className="h-4 w-4" /> },
    { label: 'Charging Sessions', to: '/operator/sessions', icon: <Activity className="h-4 w-4" /> },
    { label: 'Fleet Management', to: '/operator/fleets', icon: <Truck className="h-4 w-4" /> },
    { label: 'Analytics', to: '/operator/analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { label: 'AI Intelligence', to: '/operator/ai', icon: <BrainCircuit className="h-4 w-4" /> },
    { label: 'Reports', to: '/operator/reports', icon: <FileSpreadsheet className="h-4 w-4" /> },
    { label: 'Settings', to: '/operator/settings', icon: <Settings className="h-4 w-4" /> },
  ];

  const navItems = portal === 'ev' ? evNav : operatorNav;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-midnight text-ink-primary">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-line bg-midnight-800 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-line px-5">
          <NavLink to="/">
            <BrandLogo />
          </NavLink>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-ink-secondary hover:text-ink-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-3 border-b border-line-subtle">
          <div className="flex items-center justify-between rounded-lg bg-midnight-700/80 px-3 py-2 border border-line">
            <div className="flex items-center gap-2 text-xs">
              <Cpu className="h-3.5 w-3.5 text-limevolt" />
              <span className="font-medium text-ink-primary">
                {portal === 'ev' ? 'EV Driver Portal' : 'Operator & Fleet'}
              </span>
            </div>
            <span className="text-[10px] uppercase tracking-wider text-cyantech font-semibold">
              {user?.role.name.replace('_', ' ')}
            </span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-limevolt-muted text-limevolt border border-limevolt/25'
                    : 'text-ink-secondary hover:bg-midnight-700 hover:text-ink-primary border border-transparent'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-line p-4 space-y-3">
          {user?.role.name === 'admin' && (
            <button
              onClick={() => navigate(portal === 'ev' ? '/operator' : '/ev')}
              className="w-full rounded-lg border border-line bg-midnight-700 px-3 py-2 text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors"
            >
              Switch to {portal === 'ev' ? 'Operator Console' : 'EV User Portal'}
            </button>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink-primary truncate">{user?.full_name}</p>
              <p className="text-[11px] text-ink-muted truncate">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="rounded-lg border border-line p-2 text-ink-secondary hover:text-rose-400 hover:border-rose-500/40 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-midnight/90 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg border border-line p-2 text-ink-secondary hover:text-ink-primary"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-line bg-midnight-800 px-2.5 py-1 text-[11px] text-ink-secondary">
              <span className="h-1.5 w-1.5 rounded-full bg-limevolt" />
              Demo Environment · Nashik & Maharashtra Grid
            </span>
          </div>

          <div className="flex items-center gap-3 relative">
            <button
              onClick={() => setNotifOpen((v) => !v)}
              className="relative rounded-lg border border-line bg-midnight-800 p-2 text-ink-secondary hover:text-ink-primary transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-limevolt text-[10px] font-bold text-midnight">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 rounded-xl border border-line bg-midnight-700 p-3 shadow-panel z-50">
                <div className="flex items-center justify-between pb-2 border-b border-line">
                  <span className="text-xs font-semibold text-ink-primary">Notifications</span>
                  <button
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-ink-muted hover:text-ink-primary"
                  >
                    Close
                  </button>
                </div>
                <div className="mt-2 max-h-64 overflow-y-auto space-y-2">
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-ink-muted">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => !n.is_read && markRead(n.id)}
                        className={`cursor-pointer rounded-lg border p-2.5 text-xs transition-colors ${
                          n.is_read
                            ? 'border-line-subtle bg-midnight-800/50 text-ink-muted'
                            : 'border-limevolt/30 bg-limevolt/5 text-ink-primary'
                        }`}
                      >
                        <p className="font-medium">{n.title}</p>
                        <p className="mt-0.5 text-[11px] text-ink-secondary">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
