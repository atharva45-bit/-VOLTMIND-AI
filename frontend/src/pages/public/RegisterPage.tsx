import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, UserPlus } from 'lucide-react';
import { BrandLogo } from '../../components/ui';
import { getDefaultRouteForRole, useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../services/api';
import type { RoleName } from '../../types';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [roleName, setRoleName] = useState<RoleName>('ev_user');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await register({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
        role_name: roleName,
      });
      toast('Account created successfully', 'success');
      navigate(getDefaultRouteForRole(user.role.name));
    } catch (err) {
      setError(extractApiError(err, 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-line bg-midnight-700 p-7 shadow-panel">
        <BrandLogo />
        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink-primary">
          Create your VoltMind account
        </h1>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Join the connected EV charging and predictive mobility ecosystem.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1.5">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Deshmukh"
              className="w-full rounded-xl border border-line bg-midnight-800 px-3.5 py-2.5 text-sm text-ink-primary focus:border-limevolt focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@example.com"
                className="w-full rounded-xl border border-line bg-midnight-800 px-3.5 py-2.5 text-sm text-ink-primary focus:border-limevolt focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1.5">Phone (Optional)</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91-98230-00000"
                className="w-full rounded-xl border border-line bg-midnight-800 px-3.5 py-2.5 text-sm text-ink-primary focus:border-limevolt focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1.5">Account Role</label>
            <select
              value={roleName}
              onChange={(e) => setRoleName(e.target.value as RoleName)}
              className="w-full rounded-xl border border-line bg-midnight-800 px-3.5 py-2.5 text-sm text-ink-primary focus:border-limevolt focus:outline-none"
            >
              <option value="ev_user">EV Owner</option>
              <option value="station_operator">Station Operator</option>
              <option value="fleet_manager">Fleet Manager</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1.5">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-xl border border-line bg-midnight-800 px-3.5 py-2.5 text-sm text-ink-primary focus:border-limevolt focus:outline-none"
              required
              minLength={6}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-limevolt px-4 py-2.5 text-sm font-semibold text-midnight hover:bg-limevolt-hover transition-colors disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-ink-secondary">
          Already have an account?{' '}
          <Link to="/login" className="text-limevolt font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};
