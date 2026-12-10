import { ArrowRight, ShieldCheck, Truck, MapPin, Cpu, Bell, BarChart3, Sun, Moon } from 'lucide-react';

interface LandingPageProps {
  onOpenAuth: (initialTab?: 'login' | 'register') => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  isAuthenticated: boolean;
  onEnterDashboard: () => void;
}

const CAPABILITIES = [
  {
    num: '01',
    title: 'Disaster & Weather Monitoring',
    summary:
      'Ingests live precipitation, wind telemetry, and field incident reports across floods, cyclones, earthquakes, and supply disruptions.',
    metric: 'Real-time triage across 6 hazard classes',
    icon: ShieldCheck,
  },
  {
    num: '02',
    title: 'Supplier & Expiry Control',
    summary:
      'Tracks warehouse capacities, water, rations, trauma kits, and thermal blankets while flagging low stock and expiring batches automatically.',
    metric: 'Automated stock-to-request matching',
    icon: Truck,
  },
  {
    num: '03',
    title: 'Corridor & Detour Intelligence',
    summary:
      'Maps flooded bridges and road closures on OpenStreetMap, computing bypass waypoints, safe distances, and accurate convoy ETAs.',
    metric: 'Dynamic avoidance around active hazards',
    icon: MapPin,
  },
  {
    num: '04',
    title: 'Eight-Agent Logistics Swarm',
    summary:
      'Eight specialized AI agents coordinate demand forecasting, routing, fleet staging, and notifications under strict human officer sign-off.',
    metric: 'Human-in-the-loop dispatch authorization',
    icon: Cpu,
  },
];

const ROLES = [
  {
    role: 'Command Admin',
    scope: 'Full system governance, responder verification, warehouse certification, and escalation overrides.',
  },
  {
    role: 'Emergency Officer',
    scope: 'Incident triage, AI plan authorization, convoy dispatch release, and road closure management.',
  },
  {
    role: 'Verified Supplier',
    scope: 'Warehouse registration, stock replenishment, expiration tracking, and pick-ticket allocation.',
  },
  {
    role: 'Fleet Driver',
    scope: 'GPS position reporting, bypass route navigation, transit status updates, and delivery confirmation.',
  },
  {
    role: 'NGO Coordinator',
    scope: 'Shelter supply requests, demand prioritization, and multi-channel relief tracking.',
  },
  {
    role: 'Field Volunteer',
    scope: 'Rapid incident reporting, road blockage alerts, and ground verification.',
  },
];

export function LandingPage({
  onOpenAuth,
  darkMode,
  onToggleDarkMode,
  isAuthenticated,
  onEnterDashboard,
}: LandingPageProps) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#0B1D3A] dark:text-white whitespace-nowrap shrink-0"
          >
            RESQFLOW AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#capabilities"
              className="hover:text-[#0B1D3A] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#swarm"
              className="hover:text-[#0B1D3A] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              AI Swarm
            </a>
            <a
              href="#roles"
              className="hover:text-[#0B1D3A] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Access Roles
            </a>
            <a
              href="#analytics-preview"
              className="hover:text-[#0B1D3A] dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Operations
            </a>
          </nav>

          <div className="shrink-0">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onEnterDashboard}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Open Command Center
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0B1D3A] hover:bg-slate-800 dark:bg-red-600 dark:hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div>
                <div className="flex items-center justify-between gap-4">
                  <p className="text-xs font-medium text-red-600 dark:text-red-400 tracking-wide">
                    Emergency Supply Chain &amp; Relief Coordination
                  </p>
                  <button
                    type="button"
                    onClick={onToggleDarkMode}
                    aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                    className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                    <span>{darkMode ? 'Light Theme' : 'Dark Theme'}</span>
                  </button>
                </div>

                <h1
                  className="mt-5 font-display font-bold text-[#0B1D3A] dark:text-white tracking-tight leading-[1.08]"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
                >
                  Coordinate disaster relief convoys before supply lines fail.
                </h1>

                <p className="mt-5 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  RESQFLOW AI unifies live disaster alerts, verified warehouse inventory, hazard-aware
                  OpenStreetMap routing, and an eight-agent logistics swarm—with mandatory human
                  officer sign-off on every dispatch.
                </p>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-4">
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={onEnterDashboard}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Launch Command Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register')}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Register Responder Account</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="px-5 py-3 text-sm font-medium text-[#0B1D3A] dark:text-slate-100 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      Operator Sign In
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0B1D3A] relative">
                <img
                  src="/src/assets/images/resqflow_hero_command_1796890580264.jpg"
                  alt="Emergency operations coordinators reviewing regional flood hydrology and supply convoy routes"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent text-white">
                  <p className="text-xs font-medium text-slate-200">
                    Regional Hydrology &amp; Convoy Dispatch · Human-Authorized Control
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Proof Strip */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="p-6">
              <p className="font-mono text-2xl font-semibold text-[#0B1D3A] dark:text-white tabular-nums">
                8 Agents
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Collaborative detection, demand, routing, and allocation swarm
              </p>
            </div>
            <div className="p-6">
              <p className="font-mono text-2xl font-semibold text-[#0B1D3A] dark:text-white tabular-nums">
                100% Gated
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Officer approval required before vehicle dispatch or stock lock
              </p>
            </div>
            <div className="p-6">
              <p className="font-mono text-2xl font-semibold text-[#0B1D3A] dark:text-white tabular-nums">
                6 Roles
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Admin, Officer, Supplier, Driver, NGO, and Volunteer access
              </p>
            </div>
            <div className="p-6">
              <p className="font-mono text-2xl font-semibold text-[#0B1D3A] dark:text-white tabular-nums">
                PDF + CSV
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Auditable incident, stock, and delivery performance reports
              </p>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Section */}
        <section
          id="capabilities"
          className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-16"
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                Operational Architecture
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#0B1D3A] dark:text-white tracking-tight">
                End-to-end relief coordination built for disrupted infrastructure.
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {CAPABILITIES.map((cap, idx) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.num}
                    className={`p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex flex-col justify-between ${
                      idx === 0 ? 'lg:col-span-2' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{cap.num}</span>
                        <Icon className="w-4 h-4 text-[#0B1D3A] dark:text-slate-300" />
                      </div>
                      <h3 className="mt-4 font-display text-xl font-semibold text-[#0B1D3A] dark:text-white">
                        {cap.title}
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {cap.summary}
                      </p>
                    </div>
                    <p className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300">
                      {cap.metric}
                    </p>
                  </div>
                );
              })}

              <div className="lg:col-span-2 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 md:grid-cols-12">
                <div className="md:col-span-6 h-60 md:h-auto">
                  <img
                    src="/src/assets/images/resqflow_relief_convoy_1796890580243.jpg"
                    alt="Emergency relief logistics trucks loading drinking water and medical crates"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="md:col-span-6 p-6 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Warehouse to Shelter Verification
                    </p>
                    <h3 className="mt-2 font-display text-xl font-semibold text-[#0B1D3A] dark:text-white">
                      Verified Staging &amp; Dispatch Confirmation
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Every pallet matched by the Resource Allocation Agent is verified against depot
                      thresholds, loaded onto an assigned fleet unit, and tracked to confirmed delivery.
                    </p>
                  </div>
                  <div className="mt-6 flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-red-600" />
                      In-App, Email &amp; SMS alerts
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <BarChart3 className="w-3.5 h-3.5 text-[#0B1D3A] dark:text-slate-300" />
                      Live SLA telemetry
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 8-Agent Swarm Architecture */}
        <section id="swarm" className="max-w-7xl mx-auto px-6 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4">
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                Multi-Agent Coordination
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#0B1D3A] dark:text-white tracking-tight">
                Eight specialized agents working in sequence.
              </h2>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Each specialist agent analyzes live database telemetry, passes structured findings
                downstream, and awaits human command approval before any convoy moves.
              </p>
            </div>
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                ['01. Emergency Monitoring Agent', 'Scores disaster severity, affected population, and weather hazards.'],
                ['02. Inventory Agent', 'Audits verified depot stock, reserved quantities, shortages, and expiry dates.'],
                ['03. Demand Prediction Agent', 'Forecasts 72-hour water, food, medical, and blanket requirements.'],
                ['04. Route Intelligence Agent', 'Detects flooded corridors and computes detour waypoints and ETAs.'],
                ['05. Logistics Agent', 'Selects ready vehicles matching payload weight and depot proximity.'],
                ['06. Resource Allocation Agent', 'Pairs open requests with optimal inventory batches without double-booking.'],
                ['07. Communication Agent', 'Prepares driver briefs, pick tickets, and coordinator updates.'],
                ['08. Central AI Orchestrator', 'Consolidates all findings into an approval-gated execution plan.'],
              ].map(([name, desc]) => (
                <div
                  key={name}
                  className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                >
                  <p className="font-display text-sm font-semibold text-[#0B1D3A] dark:text-white">
                    {name}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Role-Based Access */}
        <section
          id="roles"
          className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-16"
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                Role-Based Operations
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#0B1D3A] dark:text-white tracking-tight">
                Dedicated permissions for every response team.
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {ROLES.map((item) => (
                <div
                  key={item.role}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                >
                  <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
                    {item.role}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.scope}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Analytics & Action Footer Banner */}
        <section id="analytics-preview" className="max-w-7xl mx-auto px-6 py-16">
          <div className="rounded-xl bg-[#0B1D3A] text-white p-8 md:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight">
                Ready to coordinate regional emergency logistics?
              </h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Sign in with your responder account to monitor active incidents, inspect supply
                shortages, run the 8-agent swarm, and export audit reports.
              </p>
            </div>
            <button
              type="button"
              onClick={() => (isAuthenticated ? onEnterDashboard() : onOpenAuth('login'))}
              className="px-6 py-3 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Enter Command Center' : 'Open Command Portal'}
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            RESQFLOW AI · Emergency Response &amp; Supply Chain Logistics
          </span>
          <div className="flex items-center gap-4">
            <a href="#capabilities" className="hover:text-slate-900 dark:hover:text-white">
              Capabilities
            </a>
            <span aria-hidden="true">·</span>
            <a href="#swarm" className="hover:text-slate-900 dark:hover:text-white">
              AI Swarm
            </a>
            <span aria-hidden="true">·</span>
            <a href="#roles" className="hover:text-slate-900 dark:hover:text-white">
              Roles
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
