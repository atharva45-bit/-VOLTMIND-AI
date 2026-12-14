import React from 'react';
import { AlertTriangle, ChevronRight, Info, Loader2, RefreshCw, X } from 'lucide-react';
import { Link } from 'react-router-dom';

export const BrandLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div className="flex items-center gap-2.5 select-none">
    <div className="h-8 w-8 rounded-lg bg-limevolt flex items-center justify-center text-midnight font-bold text-sm tracking-tight shadow-sm">
      VM
    </div>
    {!compact && (
      <div className="flex flex-col leading-none">
        <span className="text-[15px] font-semibold tracking-tight text-ink-primary">
          VoltMind <span className="text-limevolt">AI</span>
        </span>
        <span className="text-[10px] text-ink-secondary tracking-wider uppercase mt-0.5">
          Mobility OS
        </span>
      </div>
    )}
  </div>
);

interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  accent?: 'lime' | 'cyan' | 'neutral' | 'amber' | 'rose';
  badge?: string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  accent = 'neutral',
  badge,
}) => {
  const accentRing =
    accent === 'lime'
      ? 'text-limevolt bg-limevolt-muted'
      : accent === 'cyan'
      ? 'text-cyantech bg-cyantech-muted'
      : accent === 'amber'
      ? 'text-amber-300 bg-amber-500/10'
      : accent === 'rose'
      ? 'text-rose-300 bg-rose-500/10'
      : 'text-ink-secondary bg-midnight-600/60';

  return (
    <div className="rounded-xl border border-line bg-midnight-700 p-5 shadow-card transition-colors hover:border-line/80">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-secondary">{title}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-ink-primary tabular-nums">
            {value}
          </p>
        </div>
        {icon && <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${accentRing}`}>{icon}</div>}
      </div>
      {(subtitle || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          {subtitle && <span className="text-ink-secondary truncate">{subtitle}</span>}
          {badge && (
            <span className="rounded-md bg-midnight-800 px-2 py-0.5 text-[11px] font-medium text-ink-secondary border border-line">
              {badge}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const norm = status.toLowerCase();
  let cls = 'bg-midnight-600/70 text-ink-secondary border-line';
  if (['available', 'confirmed', 'active', 'completed', 'on_duty', 'healthy', 'low', 'trained'].includes(norm)) {
    cls = 'bg-limevolt/12 text-limevolt border-limevolt/30';
  } else if (['occupied', 'pending', 'charging', 'medium', 'acknowledged', 'scheduled'].includes(norm)) {
    cls = 'bg-cyantech/12 text-cyantech border-cyantech/30';
  } else if (['maintenance', 'idle', 'open'].includes(norm)) {
    cls = 'bg-amber-500/12 text-amber-300 border-amber-500/30';
  } else if (['cancelled', 'offline', 'interrupted', 'high'].includes(norm)) {
    cls = 'bg-rose-500/12 text-rose-300 border-rose-500/30';
  }

  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

interface PageHeaderProps {
  title: string;
  description?: string;
  breadcrumbs?: { label: string; to?: string }[];
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  breadcrumbs,
  actions,
}) => (
  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="mb-1.5 flex items-center gap-1.5 text-xs text-ink-muted">
          {breadcrumbs.map((bc, idx) => (
            <React.Fragment key={bc.label}>
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5" />}
              {bc.to ? (
                <Link to={bc.to} className="hover:text-ink-primary transition-colors">
                  {bc.label}
                </Link>
              ) : (
                <span className="text-ink-secondary">{bc.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}
      <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">{title}</h1>
      {description && <p className="mt-1 text-sm text-ink-secondary max-w-2xl">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
  </div>
);

export const DemoBanner: React.FC<{ message: string }> = ({ message }) => (
  <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-cyantech/25 bg-cyantech/5 px-4 py-2.5 text-xs text-ink-secondary">
    <Info className="h-4 w-4 text-cyantech shrink-0 mt-0.5" />
    <span>{message}</span>
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading data...' }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-midnight-700/60 py-14 text-center">
    <Loader2 className="h-7 w-7 animate-spin text-limevolt mb-3" />
    <p className="text-sm text-ink-secondary">{label}</p>
  </div>
);

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/5 py-10 px-6 text-center">
    <AlertTriangle className="h-7 w-7 text-rose-400 mb-2.5" />
    <p className="text-sm font-medium text-ink-primary">Unable to load data</p>
    <p className="mt-1 text-xs text-ink-secondary max-w-md">{message}</p>
    {onRetry && (
      <button
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-line bg-midnight-700 px-3.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-midnight-600 transition-colors"
      >
        <RefreshCw className="h-3.5 w-3.5" /> Retry
      </button>
    )}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-midnight-800/50 py-12 px-6 text-center">
    <p className="text-sm font-medium text-ink-primary">{title}</p>
    <p className="mt-1 text-xs text-ink-secondary max-w-md">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
  loading = false,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-line bg-midnight-700 p-6 shadow-panel">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-ink-primary">{title}</h3>
          <button onClick={onCancel} className="text-ink-muted hover:text-ink-primary">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{message}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            onClick={onCancel}
            disabled={loading}
            className="rounded-lg border border-line bg-midnight-800 px-4 py-2 text-xs font-medium text-ink-secondary hover:text-ink-primary transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400 transition-colors disabled:opacity-60"
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
