import React from 'react';
import { Navigate } from 'react-router-dom';
import { LoadingState } from '../components/ui';
import { getDefaultRouteForRole, useAuth } from '../context/AuthContext';
import type { RoleName } from '../types';

interface ProtectedRouteProps {
  allowedRoles?: RoleName[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles, children }) => {
  const { isAuthenticated, loading, user } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-midnight flex items-center justify-center p-6">
        <LoadingState label="Verifying session..." />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role.name)) {
    return <Navigate to={getDefaultRouteForRole(user.role.name)} replace />;
  }

  return <>{children}</>;
};
