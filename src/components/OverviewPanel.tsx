import { useState } from 'react';
import {
  AlertTriangle,
  Package,
  Truck,
  Bell,
  ArrowRight,
  Database,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { seedOperationalDemoData } from '../lib/firestoreData.ts';
import type {
  Delivery,
  Emergency,
  InventoryItem,
  NotificationRecord,
  SupplyRequest,
  UserProfile,
  Vehicle,
  Warehouse,
} from '../types/resqflow.ts';

interface OverviewPanelProps {
  profile: UserProfile;
  emergencies: Emergency[];
  requests: SupplyRequest[];
  warehouses: Warehouse[];
  inventory: InventoryItem[];
  vehicles: Vehicle[];
  deliveries: Delivery[];
  notifications: NotificationRecord[];
  onNavigate: (tab: string) => void;
}

export function OverviewPanel({
  profile,
  emergencies,
  requests,
  warehouses,
  inventory,
  vehicles,
  deliveries,
  notifications,
  onNavigate,
}: OverviewPanelProps) {
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [seedSuccess, setSeedSuccess] = useState(false);

  const activeEmergencies = emergencies.filter((e) => e.status === 'active');
  const affectedRegions = new Set(activeEmergencies.map((e) => e.region)).size;
  const openRequests = requests.filter((r) => ['pending', 'approved', 'allocated'].includes(r.status));
  const totalAvailableUnits = inventory
    .filter((i) => i.status !== 'expired')
    .reduce((sum, i) => sum + Math.max(0, i.quantity - i.reservedQuantity), 0);
  const shortages = inventory.filter((i) => i.status === 'low_stock' || i.status === 'expired');
  const availableVehicles = vehicles.filter((v) => v.status === 'available');
  const activeDeliveries = deliveries.filter((d) =>
    ['pending_approval', 'authorized', 'in_transit'].includes(d.status),
  );
  const unreadNotifs = notifications.filter((n) => !n.read);

  const handleLoadDemo = async () => {
    setSeeding(true);
    setSeedError(null);
    setSeedSuccess(false);
    try {
      await seedOperationalDemoData(profile.uid, profile.displayName, profile.role);
      setSeedSuccess(true);
    } catch (err) {
      setSeedError(err instanceof Error ? err.message : 'Unable to load sample scenario.');
    } finally {
      setSeeding(false);
    }
  };

  const kpis = [
    { label: 'Active Emergencies', value: activeEmergencies.length, note: `${affectedRegions} region(s) impacted`, alert: activeEmergencies.length > 0 },
    { label: 'Open Supply Requests', value: openRequests.length, note: `${requests.length} total logged`, alert: openRequests.length > 0 },
    { label: 'Available Stock Units', value: totalAvailableUnits.toLocaleString(), note: `${warehouses.length} depot(s) tracked`, alert: false },
    { label: 'Shortages & Expired', value: shortages.length, note: 'Items below threshold or expired', alert: shortages.length > 0 },
    { label: 'Available Vehicles', value: availableVehicles.length, note: `${vehicles.length} registered fleet`, alert: false },
    { label: 'Active Deliveries', value: activeDeliveries.length, note: `${deliveries.filter((d) => d.status === 'delivered').length} completed`, alert: false },
    { label: 'Unread Notifications', value: unreadNotifs.length, note: 'In-app, email & SMS alerts', alert: unreadNotifs.length > 0 },
    { label: 'Affected Residents', value: activeEmergencies.reduce((s, e) => s + e.affectedPopulation, 0).toLocaleString(), note: 'Across active incidents', alert: false },
  ];

  return (
    <div className="space-y-6">
      {/* Operational Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div>
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            Command Summary · {profile.role.toUpperCase()}
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-[#0B1D3A] dark:text-white">
            Regional Disaster &amp; Logistics Overview
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Monitor live incidents, supply gaps, fleet readiness, and human-authorized dispatches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={seeding}
            onClick={handleLoadDemo}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{seeding ? 'Loading Demo Data...' : 'Load Sample Scenario'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('swarm')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors whitespace-nowrap"
          >
            <span>Run AI Swarm Plan</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {seedError && (
        <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
          {seedError}
        </div>
      )}
      {seedSuccess && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Sample operational scenario (clearly labeled demo data) synced to database.</span>
        </div>
      )}

      {/* 8-Card KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
            <p
              className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                kpi.alert ? 'text-red-600 dark:text-red-400' : 'text-[#0B1D3A] dark:text-white'
              }`}
            >
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{kpi.note}</p>
          </div>
        ))}
      </div>

      {/* Two-Column Operational Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active Emergencies */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
                Active Emergencies &amp; Affected Regions
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('emergencies')}
              className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
            >
              Manage All
            </button>
          </div>

          {activeEmergencies.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                No active emergencies logged yet.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Report a disaster incident or click &ldquo;Load Sample Scenario&rdquo; above.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {activeEmergencies.slice(0, 5).map((em) => (
                <div key={em.id} className="py-3.5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {em.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      <span className="capitalize">{em.disasterType.replace('_', ' ')}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{em.region}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">
                        {em.affectedPopulation.toLocaleString()} affected
                      </span>
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold uppercase tracking-wide shrink-0 ${
                      em.severity === 'critical'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {em.severity}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Shortages & Recent Notifications */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-amber-600" />
                <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
                  Supply Shortages &amp; Expiry Flags
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-medium text-[#0B1D3A] dark:text-slate-200 hover:underline"
              >
                Inventory
              </button>
            </div>
            {shortages.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 dark:text-slate-400">
                All tracked inventory items are above minimum thresholds.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {shortages.slice(0, 4).map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.warehouseName}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-xs font-semibold text-red-600 dark:text-red-400 tabular-nums">
                        {item.quantity} {item.unit}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.status === 'expired' ? 'Expired' : `Min ${item.minThreshold}`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#0B1D3A] dark:text-slate-300" />
                <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
                  Recent Notifications
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="text-xs font-medium text-[#0B1D3A] dark:text-slate-200 hover:underline"
              >
                Inbox
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 dark:text-slate-400">
                No notifications received yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {notifications.slice(0, 4).map((n) => (
                  <div key={n.id} className="py-2.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="uppercase">{n.channel}</span>
                      <span>{n.read ? 'Read' : 'Unread'}</span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-white">
                      {n.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {n.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Deliveries Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#0B1D3A] dark:text-slate-300" />
            <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
              Active Relief Dispatches
            </h3>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Live Map</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('deliveries')}
              className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
            >
              Fleet &amp; Approvals
            </button>
          </div>
        </div>

        {activeDeliveries.length === 0 ? (
          <p className="py-6 text-xs text-slate-500 dark:text-slate-400">
            No active dispatches in progress. Match inventory or run the AI Swarm to stage a dispatch.
          </p>
        ) : (
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Cargo</th>
                  <th className="py-2.5 pr-4 font-medium">Driver</th>
                  <th className="py-2.5 pr-4 font-medium">Route Summary</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Distance</th>
                  <th className="py-2.5 pr-4 font-medium text-right">ETA</th>
                  <th className="py-2.5 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {activeDeliveries.slice(0, 6).map((del) => (
                  <tr key={del.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">
                      {del.itemName} ({del.quantity})
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">{del.driverName}</td>
                    <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {del.routeSummary}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                      {del.distanceKm} km
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                      {del.etaMinutes} min
                    </td>
                    <td className="py-2.5 text-right font-medium capitalize text-slate-800 dark:text-slate-200">
                      {del.status.replace('_', ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
