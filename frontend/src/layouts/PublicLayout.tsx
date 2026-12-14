import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from '../components/ui';
import { getDefaultRouteForRole, useAuth } from '../context/AuthContext';

export const PublicLayout: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { label: 'Home', to: '/' },
    { label: 'Explore Stations', to: '/explore' },
    { label: 'Features', to: '/#features' },
    { label: 'Intelligence', to: '/#intelligence' },
    { label: 'About', to: '/#about' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-midnight text-ink-primary">
      <header className="sticky top-0 z-40 border-b border-line bg-midnight/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" onClick={() => setMobileOpen(false)}>
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm">
            {navLinks.map((item) =>
              item.to.includes('#') ? (
                <a
                  key={item.label}
                  href={item.to}
                  className="text-ink-secondary hover:text-ink-primary transition-colors"
                >
                  {item.label}
                </a>
              ) : (
                <NavLink
                  key={item.label}
                  to={item.to}
                  end
                  className={({ isActive }) =>
                    isActive
                      ? 'text-limevolt font-medium'
                      : 'text-ink-secondary hover:text-ink-primary transition-colors'
                  }
                >
                  {item.label}
                </NavLink>
              )
            )}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated && user ? (
              <Link
                to={getDefaultRouteForRole(user.role.name)}
                className="rounded-lg bg-limevolt px-4 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover transition-colors"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg border border-line px-4 py-2 text-xs font-medium text-ink-primary hover:bg-midnight-700 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-limevolt px-4 py-2 text-xs font-semibold text-midnight hover:bg-limevolt-hover transition-colors"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden rounded-lg border border-line p-2 text-ink-secondary hover:text-ink-primary"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-line bg-midnight-800 px-4 py-4 space-y-3">
            {navLinks.map((item) => (
              <a
                key={item.label}
                href={item.to}
                onClick={() => setMobileOpen(false)}
                className="block py-1.5 text-sm text-ink-secondary hover:text-ink-primary"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-3 border-t border-line flex items-center gap-2.5">
              {isAuthenticated && user ? (
                <Link
                  to={getDefaultRouteForRole(user.role.name)}
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center rounded-lg bg-limevolt px-4 py-2 text-xs font-semibold text-midnight"
                >
                  Open Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 text-center rounded-lg border border-line px-4 py-2 text-xs font-medium"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 text-center rounded-lg bg-limevolt px-4 py-2 text-xs font-semibold text-midnight"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-midnight-800/70">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <BrandLogo />
              <p className="mt-3 text-sm text-ink-secondary max-w-md leading-relaxed">
                Intelligent Charging. Smarter Mobility. Built as a full-stack EV charging intelligence,
                predictive analytics, and fleet operations platform.
              </p>
              <p className="mt-3 text-xs text-ink-muted">
                Demonstration software environment — station telemetry, battery readings, and session feeds are simulated.
              </p>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">Platform</h4>
              <ul className="mt-3 space-y-2 text-sm text-ink-secondary">
                <li><Link to="/explore" className="hover:text-ink-primary">Find Stations</Link></li>
                <li><Link to="/login" className="hover:text-ink-primary">EV User Portal</Link></li>
                <li><Link to="/login" className="hover:text-ink-primary">Operator & Fleet Console</Link></li>
                <li><a href="/#intelligence" className="hover:text-ink-primary">AI Intelligence</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-primary">Project Info</h4>
              <ul className="mt-3 space-y-2 text-sm text-ink-secondary">
                <li>Nashik & Maharashtra Corridor Demo</li>
                <li>FastAPI + React + Scikit-learn + XGBoost</li>
                <li>contact@voltmind.ai</li>
              </ul>
            </div>
          </div>
          <div className="mt-10 border-t border-line pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-muted">
            <span>&copy; {new Date().getFullYear()} VoltMind AI Ecosystem.</span>
            <span>Intelligent Charging. Smarter Mobility.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
