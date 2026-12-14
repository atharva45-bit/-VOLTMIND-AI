import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { BatteryInsightsPage } from './pages/ev/BatteryInsightsPage';
import { ChargingHistoryPage } from './pages/ev/ChargingHistoryPage';
import { EvOverviewPage } from './pages/ev/EvOverviewPage';
import { EvReservationsPage } from './pages/ev/EvReservationsPage';
import { RoutePlannerPage } from './pages/ev/RoutePlannerPage';
import { VehiclesPage } from './pages/ev/VehiclesPage';
import { AiIntelligencePage } from './pages/operator/AiIntelligencePage';
import { AnalyticsReportsPage } from './pages/operator/AnalyticsReportsPage';
import { FleetManagementPage } from './pages/operator/FleetManagementPage';
import { OperatorChargersPage } from './pages/operator/OperatorChargersPage';
import { OperatorOverviewPage } from './pages/operator/OperatorOverviewPage';
import { OperatorReservationsPage } from './pages/operator/OperatorReservationsPage';
import { OperatorSessionsPage } from './pages/operator/OperatorSessionsPage';
import { OperatorStationsPage } from './pages/operator/OperatorStationsPage';
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/public/LoginPage';
import { NotFoundPage } from './pages/public/NotFoundPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { StationsDiscoveryPage } from './pages/public/StationsDiscoveryPage';
import { SettingsPage } from './pages/shared/SettingsPage';
import { ProtectedRoute } from './routes/ProtectedRoute';

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Website */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/explore" element={<StationsDiscoveryPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>

            {/* EV User Portal */}
            <Route
              path="/ev"
              element={
                <ProtectedRoute allowedRoles={['ev_user', 'admin']}>
                  <DashboardLayout portal="ev" />
                </ProtectedRoute>
              }
            >
              <Route index element={<EvOverviewPage />} />
              <Route path="stations" element={<StationsDiscoveryPage embedded />} />
              <Route path="route-planner" element={<RoutePlannerPage />} />
              <Route path="vehicles" element={<VehiclesPage />} />
              <Route path="reservations" element={<EvReservationsPage />} />
              <Route path="history" element={<ChargingHistoryPage />} />
              <Route path="battery" element={<BatteryInsightsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Operator & Fleet Management Portal */}
            <Route
              path="/operator"
              element={
                <ProtectedRoute allowedRoles={['station_operator', 'fleet_manager', 'admin']}>
                  <DashboardLayout portal="operator" />
                </ProtectedRoute>
              }
            >
              <Route index element={<OperatorOverviewPage />} />
              <Route
                path="stations"
                element={
                  <ProtectedRoute allowedRoles={['station_operator', 'admin']}>
                    <OperatorStationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="chargers"
                element={
                  <ProtectedRoute allowedRoles={['station_operator', 'admin']}>
                    <OperatorChargersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="reservations"
                element={
                  <ProtectedRoute allowedRoles={['station_operator', 'admin']}>
                    <OperatorReservationsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="sessions" element={<OperatorSessionsPage />} />
              <Route path="fleets" element={<FleetManagementPage />} />
              <Route path="analytics" element={<AnalyticsReportsPage mode="analytics" />} />
              <Route path="ai" element={<AiIntelligencePage />} />
              <Route path="reports" element={<AnalyticsReportsPage mode="reports" />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* 404 */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
};

export default App;
