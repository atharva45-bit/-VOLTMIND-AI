import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { LoginPage } from '../pages/public/LoginPage';
import { NotFoundPage } from '../pages/public/NotFoundPage';
import { KpiCard, StatusBadge } from '../components/ui';

vi.mock('../services/api', () => ({
  api: {
    get: vi.fn().mockResolvedValue({ data: {} }),
    post: vi.fn().mockResolvedValue({ data: {} }),
  },
  extractApiError: vi.fn(() => 'Error'),
}));

describe('VoltMind AI Frontend Components', () => {
  it('renders KPI card and status badge accurately', () => {
    render(
      <div>
        <KpiCard title="Available Chargers" value={24} subtitle="Nashik grid" />
        <StatusBadge status="confirmed" />
      </div>
    );
    expect(screen.getByText('Available Chargers')).toBeInTheDocument();
    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.getByText('confirmed')).toBeInTheDocument();
  });

  it('renders login page with seeded demo role quick-fill buttons', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );
    expect(screen.getByText('Sign in to VoltMind AI')).toBeInTheDocument();
    expect(screen.getByText('EV User')).toBeInTheDocument();
    expect(screen.getByText('Station Operator')).toBeInTheDocument();
    expect(screen.getByText('Fleet Manager')).toBeInTheDocument();
    expect(screen.getByText('Administrator')).toBeInTheDocument();
  });

  it('renders 404 page with home link', () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );
    expect(screen.getByText('Page not found')).toBeInTheDocument();
    expect(screen.getByText('Return Home')).toBeInTheDocument();
  });
});
