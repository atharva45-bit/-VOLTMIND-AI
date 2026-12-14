import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Loader2, LogIn } from 'lucide-react';
import { BrandLogo } from '../../components/ui';
import { getDefaultRouteForRole, useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../services/api';

const DEMO_USERS = [
  { role: 'EV User', email: 'aarav.ev@voltmind.ai', desc: 'Find chargers, manage EVs, book slots' },
  { role: 'Station Operator', email: 'priya.operator@voltmind.ai', desc: 'Stations, chargers, AI anomalies' },
  { role: 'Fleet Manager', email: 'rohan.fleet@voltmind.ai', desc: 'Fleets, vehicle SoC & utilization' },
  { role: 'Administrator', email: 'admin@voltmind.ai', desc: 'Full platform & analytics access' },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      toast(`Welcome back, ${user.full_name}`, 'success');
      navigate(getDefaultRouteForRole(user.role.name));
    } catch (err) {
      setError(extractApiError(err, 'Invalid credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('VoltMind@123');
    setError('');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-2xl border border-line bg-midnight-700 p-7 shadow-panel">
          <BrandLogo />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink-primary">Sign in to VoltMind AI</h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Access your EV driver workspace, operator console, or fleet intelligence portal.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1.5">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@voltmind.ai"
                className="w-full rounded-xl border border-line bg-midnight-800 px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-limevolt focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1.5">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-line bg-midnight-800 px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-limevolt focus:outline-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-limevolt px-4 py-2.5 text-sm font-semibold text-midnight hover:bg-limevolt-hover transition-colors disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              {submitting ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-ink-secondary">
            New to VoltMind AI?{' '}
            <Link to="/register" className="text-limevolt font-medium hover:underline">
              Create an account
            </Link>
          </p>
        </div>

        {/* Demo Credentials Panel */}
        <div className="lg:col-span-6 rounded-2xl border border-line bg-midnight-800 p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyantech">
              <KeyRound className="h-4 w-4" />
              Seeded Demonstration Accounts
            </div>
            <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
              Click any role below to populate its demo credentials, then click Sign In to verify real
              JWT authentication and role-based access control.
            </p>

            <div className="mt-5 space-y-3">
              {DEMO_USERS.map((item) => (
                <button
                  key={item.email}
                  type="button"
                  onClick={() => quickFill(item.email)}
                  className="w-full text-left rounded-xl border border-line bg-midnight-700 p-4 hover:border-limevolt/50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-ink-primary">{item.role}</span>
                    <span className="text-[11px] font-mono text-limevolt">Use Credentials</span>
                  </div>
                  <p className="mt-1 text-xs font-mono text-ink-secondary">{item.email}</p>
                  <p className="mt-1 text-xs text-ink-muted">{item.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-line bg-midnight-900/60 p-3.5 text-xs text-ink-secondary">
            Demo password for all seeded accounts: <code className="text-limevolt font-mono">VoltMind@123</code>
          </div>
        </div>
      </div>
    </div>
  );
};
