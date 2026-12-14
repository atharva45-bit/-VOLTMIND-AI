import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BatteryCharging,
  BrainCircuit,
  Compass,
  Cpu,
  MapPin,
  ShieldAlert,
  Sparkles,
  Truck,
  Wrench,
  Zap,
} from 'lucide-react';
import { PlotlyChart } from '../../components/PlotlyChart';
import { api } from '../../services/api';

interface ForecastPreview {
  hourly_forecast: { label: string; predicted_energy_kwh: number }[];
  metrics: { mae: number; rmse: number; r2: number };
  dataset_size: number;
}

export const LandingPage: React.FC = () => {
  const [forecast, setForecast] = useState<ForecastPreview | null>(null);

  useEffect(() => {
    api
      .get<ForecastPreview>('/ai/forecast?horizon_hours=24&model_type=xgboost')
      .then((res) => setForecast(res.data))
      .catch(() => {});
  }, []);

  const pillars = [
    {
      title: 'Smart Charging',
      description:
        'Discover compatible fast chargers on OpenStreetMap, inspect simulated bay availability, and reserve conflict-free charging slots in seconds.',
      icon: <Zap className="h-5 w-5 text-limevolt" />,
    },
    {
      title: 'Predictive Intelligence',
      description:
        'Python-powered XGBoost & Random Forest demand forecasting, Isolation Forest anomaly screening, and weighted multi-factor station scoring.',
      icon: <BrainCircuit className="h-5 w-5 text-cyantech" />,
    },
    {
      title: 'Fleet Management',
      description:
        'Monitor commercial EV fleets, track vehicle utilization and simulated state-of-charge, identify low-battery units, and export operational CSV reports.',
      icon: <Truck className="h-5 w-5 text-limevolt" />,
    },
  ];

  const steps = [
    {
      num: '01',
      title: 'Connect your EV',
      text: 'Add your EV specifications—battery capacity, connector standard, and energy consumption—to enable personalized range and compatibility modeling.',
    },
    {
      num: '02',
      title: 'Discover intelligent charging options',
      text: 'Rank nearby stations using our configurable multi-criteria AI scorer and plan highway corridors with automatic stop suggestions.',
    },
    {
      num: '03',
      title: 'Drive smarter with AI-powered insights',
      text: 'Reserve bays without conflicts, inspect historical charging trends, and rely on predictive analytics across personal and fleet journeys.',
    },
  ];

  const aiCapabilities = [
    {
      title: 'Demand Forecasting',
      desc: 'XGBoost and Random Forest regressors trained on hourly station patterns with MAE, RMSE, and R² evaluation.',
      icon: <Activity className="h-4 w-4 text-limevolt" />,
    },
    {
      title: 'Smart Station Recommendations',
      desc: 'Normalized weighted scoring across availability, distance, tariff, speed, and connector compatibility.',
      icon: <Sparkles className="h-4 w-4 text-cyantech" />,
    },
    {
      title: 'Battery Range Prediction',
      desc: 'Transparent kWh-to-km range estimation and journey feasibility checks for EV owners and dispatchers.',
      icon: <BatteryCharging className="h-4 w-4 text-limevolt" />,
    },
    {
      title: 'Anomaly Detection',
      desc: 'Scikit-learn Isolation Forest screens charging duration, power, and billing outliers for operator review.',
      icon: <ShieldAlert className="h-4 w-4 text-amber-300" />,
    },
    {
      title: 'Predictive Maintenance',
      desc: 'Multi-signal charger health scoring surfaces inspection priorities before downtime escalates.',
      icon: <Wrench className="h-4 w-4 text-cyantech" />,
    },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-midnight-800 px-3 py-1 text-xs text-ink-secondary">
                <span className="h-2 w-2 rounded-full bg-limevolt" />
                VoltMind AI · Electric Mobility Intelligence Platform
              </div>
              <h1 className="mt-6 text-4xl font-semibold tracking-tight text-ink-primary sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
                Powering the Next Generation of{' '}
                <span className="text-limevolt">Electric Mobility.</span>
              </h1>
              <p className="mt-5 text-base sm:text-lg text-ink-secondary max-w-2xl leading-relaxed">
                Discover smarter charging, intelligent route planning and predictive EV insights — all in
                one connected ecosystem.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/explore"
                  className="inline-flex items-center gap-2 rounded-xl bg-limevolt px-5 py-3 text-sm font-semibold text-midnight hover:bg-limevolt-hover transition-colors"
                >
                  <MapPin className="h-4 w-4" />
                  Explore Charging Stations
                </Link>
                <a
                  href="#intelligence"
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-midnight-800 px-5 py-3 text-sm font-medium text-ink-primary hover:bg-midnight-700 transition-colors"
                >
                  Explore Intelligence
                  <ArrowRight className="h-4 w-4 text-cyantech" />
                </a>
              </div>
              <div className="mt-10 grid grid-cols-3 gap-6 border-t border-line pt-6 max-w-lg">
                <div>
                  <p className="text-xl font-semibold text-ink-primary tabular-nums">10 Hubs</p>
                  <p className="text-xs text-ink-secondary mt-0.5">Nashik & MH Corridor (Demo)</p>
                </div>
                <div>
                  <p className="text-xl font-semibold text-limevolt tabular-nums">4 Models</p>
                  <p className="text-xs text-ink-secondary mt-0.5">XGBoost, RF, IsoForest, Scorer</p>
                </div>
                <div>
                  <p className="text-xl font-semibold text-cyantech tabular-nums">4 Roles</p>
                  <p className="text-xs text-ink-secondary mt-0.5">EV, Operator, Fleet, Admin</p>
                </div>
              </div>
            </div>

            {/* Stylized Mobility Telemetry Visual */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-line bg-midnight-800 p-5 shadow-panel">
                <div className="flex items-center justify-between border-b border-line pb-3.5">
                  <div className="flex items-center gap-2">
                    <Cpu className="h-4 w-4 text-limevolt" />
                    <span className="text-xs font-semibold tracking-wide text-ink-primary">
                      CORRIDOR GRID TOPOLOGY · DEMO
                    </span>
                  </div>
                  <span className="rounded-md bg-limevolt/10 px-2 py-0.5 text-[11px] font-medium text-limevolt">
                    Model Ready
                  </span>
                </div>

                {/* Stylized SVG corridor map */}
                <div className="mt-4 rounded-xl border border-line-subtle bg-midnight p-4">
                  <svg viewBox="0 0 360 190" className="w-full h-44">
                    <defs>
                      <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
                        <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#152033" strokeWidth="1" />
                      </pattern>
                    </defs>
                    <rect width="360" height="190" fill="url(#grid)" rx="8" />
                    {/* Route lines */}
                    <path
                      d="M 45 145 Q 115 95 178 88 T 310 42"
                      fill="none"
                      stroke="#53D5E8"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                    />
                    <path d="M 178 88 L 220 140 L 305 130" fill="none" stroke="#B8F36B" strokeWidth="2" />
                    {/* Nodes */}
                    <circle cx="45" cy="145" r="7" fill="#53D5E8" />
                    <text x="58" y="149" fill="#9AA9BB" fontSize="10">Mumbai BKC</text>

                    <circle cx="118" cy="108" r="6" fill="#B8F36B" />
                    <text x="72" y="96" fill="#F4F7FA" fontSize="10">Igatpuri Hub</text>

                    <circle cx="178" cy="88" r="9" fill="#B8F36B" stroke="#080D18" strokeWidth="2" />
                    <text x="150" y="72" fill="#B8F36B" fontSize="11" fontWeight="600">Nashik Metro</text>

                    <circle cx="220" cy="140" r="6" fill="#53D5E8" />
                    <text x="230" y="144" fill="#9AA9BB" fontSize="10">Sinnar Plaza</text>

                    <circle cx="310" cy="42" r="7" fill="#53D5E8" />
                    <text x="248" y="34" fill="#9AA9BB" fontSize="10">Pune Tech Hub</text>
                  </svg>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-line bg-midnight-700 p-3">
                    <p className="text-[11px] text-ink-secondary">Recommended Hub</p>
                    <p className="mt-1 text-xs font-semibold text-ink-primary">College Rd SuperHub</p>
                    <p className="mt-0.5 text-[11px] text-limevolt tabular-nums">120 kW · CCS2 · ₹16.5/kWh</p>
                  </div>
                  <div className="rounded-xl border border-line bg-midnight-700 p-3">
                    <p className="text-[11px] text-ink-secondary">Forecast Horizon</p>
                    <p className="mt-1 text-xs font-semibold text-ink-primary">24h Peak Load Model</p>
                    <p className="mt-0.5 text-[11px] text-cyantech tabular-nums">
                      {forecast ? `${forecast.dataset_size} hourly rows` : 'XGBoost + RF Active'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Overview: Three Pillars */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-limevolt">Platform Architecture</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink-primary">
            One connected intelligence layer for drivers, operators, and fleets.
          </h2>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {pillars.map((p) => (
            <div
              key={p.title}
              className="rounded-2xl border border-line bg-midnight-700 p-6 shadow-card hover:border-line/80 transition-colors"
            >
              <div className="h-10 w-10 rounded-xl border border-line bg-midnight-800 flex items-center justify-center">
                {p.icon}
              </div>
              <h3 className="mt-5 text-lg font-semibold text-ink-primary">{p.title}</h3>
              <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{p.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-line bg-midnight-800/45">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cyantech">Workflow</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink-primary">How VoltMind AI works</h2>
            </div>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-limevolt hover:underline"
            >
              Create free demo account <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {steps.map((s) => (
              <div key={s.num} className="rounded-2xl border border-line bg-midnight-700 p-6">
                <span className="font-mono text-xs font-semibold text-limevolt">{s.num}</span>
                <h3 className="mt-3 text-base font-semibold text-ink-primary">{s.title}</h3>
                <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Capabilities + Live Analytics Preview */}
      <section id="intelligence" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-limevolt">AI Capabilities</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink-primary">
              Real Python ML pipelines integrated with FastAPI.
            </h2>
            <p className="mt-3 text-sm text-ink-secondary leading-relaxed">
              Every analytical figure is backed by Scikit-learn, XGBoost, Pandas, or transparent physical
              formulas—never hardcoded placeholder cards.
            </p>
            <div className="mt-7 space-y-3.5">
              {aiCapabilities.map((cap) => (
                <div
                  key={cap.title}
                  className="flex items-start gap-3 rounded-xl border border-line bg-midnight-700/70 p-4"
                >
                  <div className="mt-0.5 rounded-lg bg-midnight-800 p-2 border border-line">{cap.icon}</div>
                  <div>
                    <h4 className="text-sm font-semibold text-ink-primary">{cap.title}</h4>
                    <p className="mt-1 text-xs text-ink-secondary leading-relaxed">{cap.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-line bg-midnight-700 p-6 shadow-panel">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <h3 className="text-base font-semibold text-ink-primary">
                    24-Hour Charging Demand Forecast (Model Estimate)
                  </h3>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Live output from backend <code className="text-cyantech">/api/ai/forecast</code> XGBoost model
                  </p>
                </div>
                {forecast && (
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="rounded-md border border-line bg-midnight-800 px-2.5 py-1 text-limevolt">
                      MAE {forecast.metrics.mae}
                    </span>
                    <span className="rounded-md border border-line bg-midnight-800 px-2.5 py-1 text-cyantech">
                      RMSE {forecast.metrics.rmse}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-4">
                {forecast && forecast.hourly_forecast.length > 0 ? (
                  <PlotlyChart
                    height={310}
                    data={[
                      {
                        x: forecast.hourly_forecast.map((d) => d.label),
                        y: forecast.hourly_forecast.map((d) => d.predicted_energy_kwh),
                        type: 'scatter',
                        mode: 'lines+markers',
                        name: 'Forecasted Energy (kWh)',
                        line: { color: '#B8F36B', width: 2.5 },
                        marker: { color: '#53D5E8', size: 5 },
                        fill: 'tozeroy',
                        fillcolor: 'rgba(184, 243, 107, 0.08)',
                      },
                    ]}
                    layout={{
                      yaxis: { title: { text: 'kWh' }, gridcolor: '#1E2D45' },
                    }}
                  />
                ) : (
                  <div className="h-[310px] flex items-center justify-center text-xs text-ink-muted">
                    Start the FastAPI backend to view live XGBoost demand predictions.
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-ink-secondary">
                <span>Dataset: historical & simulated Nashik/MH charging sessions</span>
                <Link to="/login" className="inline-flex items-center gap-1 text-limevolt font-medium hover:underline">
                  Open full AI Console <Compass className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About / Project Scope */}
      <section id="about" className="border-t border-line bg-midnight-800/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-line bg-midnight-700 p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <h2 className="text-xl font-semibold text-ink-primary">
                Built with engineering transparency
              </h2>
              <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                VoltMind AI implements genuine database persistence, role-based JWT authentication, transactional
                slot locking, interactive OpenStreetMap routing, and Python ML models—while clearly identifying
                simulated telemetry, battery readings, and demonstration station data.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                to="/login"
                className="rounded-xl bg-limevolt px-5 py-2.5 text-xs font-semibold text-midnight hover:bg-limevolt-hover transition-colors"
              >
                Try Demo Accounts
              </Link>
              <Link
                to="/explore"
                className="rounded-xl border border-line bg-midnight-800 px-5 py-2.5 text-xs font-medium text-ink-primary hover:bg-midnight-600 transition-colors"
              >
                Browse Map
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
