import React, { useState } from 'react';
import { Save, Shield } from 'lucide-react';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../services/api';

export const SettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/users/me', { full_name: fullName.trim(), phone: phone.trim() || null });
      await refreshUser();
      toast('Profile updated', 'success');
    } catch (err) {
      toast(extractApiError(err, 'Failed to update profile.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Account Settings"
        description="Manage your VoltMind AI profile details and inspect active role permissions."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSave} className="lg:col-span-7 rounded-2xl border border-line bg-midnight-700 p-6 space-y-4 text-xs">
          <h2 className="text-sm font-semibold text-ink-primary">Profile Details</h2>
          <div>
            <label className="block text-ink-secondary mb-1">Full Name</label>
            <input
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
            />
          </div>
          <div>
            <label className="block text-ink-secondary mb-1">Email Address</label>
            <input
              disabled
              value={user?.email || ''}
              className="w-full rounded-xl border border-line bg-midnight-900/60 px-3 py-2 text-ink-muted cursor-not-allowed"
            />
          </div>
          <div>
            <label className="block text-ink-secondary mb-1">Phone Number</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-line bg-midnight-800 px-3 py-2 text-ink-primary"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-limevolt px-4 py-2 font-semibold text-midnight hover:bg-limevolt-hover disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <div className="lg:col-span-5 rounded-2xl border border-line bg-midnight-700 p-6 space-y-4 text-xs">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-cyantech" />
            <h2 className="text-sm font-semibold text-ink-primary">Role & Scope</h2>
          </div>
          <div className="rounded-xl border border-line bg-midnight-800 p-3.5 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-ink-secondary">Assigned Role</span>
              <StatusBadge status={user?.role.name || 'ev_user'} />
            </div>
            <p className="text-ink-muted leading-relaxed">{user?.role.description}</p>
          </div>
          <div className="rounded-xl border border-line bg-midnight-800 p-3.5 text-ink-secondary leading-relaxed">
            VoltMind AI software demonstration scope: OCPP live charger hardware control, real BMS telemetry, and payment gateway settlement are designated as future-scope integrations.
          </div>
        </div>
      </div>
    </div>
  );
};
