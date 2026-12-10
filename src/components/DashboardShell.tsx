import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  AlertTriangle,
  Package,
  MapPin,
  Cpu,
  Truck,
  Bell,
  BarChart3,
  UserCog,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Home,
} from 'lucide-react';
import {
  subscribeAgentPlans,
  subscribeDeliveries,
  subscribeEmergencies,
  subscribeInventory,
  subscribeNotifications,
  subscribeRequests,
  subscribeRoadClosures,
  subscribeVehicles,
  subscribeWarehouses,
} from '../lib/firestoreData.ts';
import { OverviewPanel } from './OverviewPanel.tsx';
import { EmergenciesPanel } from './EmergenciesPanel.tsx';
import { InventoryPanel } from './InventoryPanel.tsx';
import { RoutePlannerPanel } from './RoutePlannerPanel.tsx';
import { SwarmPanel } from './SwarmPanel.tsx';
import { DeliveriesPanel } from './DeliveriesPanel.tsx';
import { NotificationsPanel } from './NotificationsPanel.tsx';
import { AnalyticsPanel } from './AnalyticsPanel.tsx';
import { ProfilePanel } from './ProfilePanel.tsx';
import type {
  AgentPlan,
  Delivery,
  Emergency,
  InventoryItem,
  NotificationRecord,
  RoadClosure,
  SupplyRequest,
  UserProfile,
  Vehicle,
  Warehouse,
} from '../types/resqflow.ts';

interface DashboardShellProps {
  profile: UserProfile;
  email: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSignOut: () => void;
  onBackToLanding: () => void;
  onProfileUpdated: (updated: UserProfile) => void;
}

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'emergencies', label: 'Emergencies & Requests', icon: AlertTriangle },
  { id: 'inventory', label: 'Suppliers & Inventory', icon: Package },
  { id: 'map', label: 'Map & Route Planning', icon: MapPin },
  { id: 'swarm', label: 'AI Swarm Command', icon: Cpu },
  { id: 'deliveries', label: 'Deliveries & Fleet', icon: Truck },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'analytics', label: 'Analytics & Exports', icon: BarChart3 },
  { id: 'profile', label: 'Profile & Access', icon: UserCog },
];

export function DashboardShell({
  profile,
  email,
  darkMode,
  onToggleDarkMode,
  onSignOut,
  onBackToLanding,
  onProfileUpdated,
}: DashboardShellProps) {
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [emergencies, setEmergencies] = useState<Emergency[]>([]);
  const [requests, setRequests] = useState<SupplyRequest[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [roadClosures, setRoadClosures] = useState<RoadClosure[]>([]);
  const [agentPlans, setAgentPlans] = useState<AgentPlan[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [listenerError, setListenerError] = useState<string | null>(null);

  const isOfficerOrAdmin = profile.role === 'admin' || profile.role === 'officer';

  useEffect(() => {
    const onErr = (err: Error) => {
      setListenerError(err.message);
    };
    const unsubs = [
      subscribeEmergencies(setEmergencies, onErr),
      subscribeRequests(setRequests, onErr),
      subscribeWarehouses(isOfficerOrAdmin, setWarehouses, onErr),
      subscribeInventory(setInventory, onErr),
      subscribeVehicles(setVehicles, onErr),
      subscribeDeliveries(setDeliveries, onErr),
      subscribeRoadClosures(setRoadClosures, onErr),
      subscribeAgentPlans(setAgentPlans, onErr),
      subscribeNotifications(profile.uid, setNotifications, onErr),
    ];
    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [profile.uid, isOfficerOrAdmin]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const currentLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label || 'Overview';

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-[#0B1D3A] text-white flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
            <button
              type="button"
              onClick={onBackToLanding}
              className="font-display text-lg font-bold tracking-tight text-white text-left"
            >
              RESQFLOW AI
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 text-slate-300 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-red-600 text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'notifications' && unreadCount > 0 && (
                    <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-white/15 text-white tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-white truncate">{profile.displayName}</p>
            <p className="text-slate-300 capitalize truncate">
              {profile.role} · {profile.region}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToLanding}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/10 hover:bg-white/15 text-white transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Site</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/10 hover:bg-red-600 text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              <span>Command Center</span>
              <span className="mx-2" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#0B1D3A] dark:text-white">{currentLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0B1D3A] text-white hover:bg-slate-800 dark:bg-red-600 dark:hover:bg-red-700 transition-colors whitespace-nowrap"
            >
              Alerts ({unreadCount})
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          {listenerError && (
            <div className="mb-5 p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
              Data synchronization warning: {listenerError}
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewPanel
              profile={profile}
              emergencies={emergencies}
              requests={requests}
              warehouses={warehouses}
              inventory={inventory}
              vehicles={vehicles}
              deliveries={deliveries}
              notifications={notifications}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'emergencies' && (
            <EmergenciesPanel
              profile={profile}
              emergencies={emergencies}
              requests={requests}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryPanel
              profile={profile}
              warehouses={warehouses}
              inventory={inventory}
              requests={requests}
              vehicles={vehicles}
              roadClosures={roadClosures}
            />
          )}

          {activeTab === 'map' && (
            <RoutePlannerPanel
              profile={profile}
              emergencies={emergencies}
              warehouses={warehouses}
              vehicles={vehicles}
              roadClosures={roadClosures}
              deliveries={deliveries}
            />
          )}

          {activeTab === 'swarm' && (
            <SwarmPanel
              profile={profile}
              emergencies={emergencies}
              requests={requests}
              warehouses={warehouses}
              inventory={inventory}
              vehicles={vehicles}
              roadClosures={roadClosures}
              agentPlans={agentPlans}
            />
          )}

          {activeTab === 'deliveries' && (
            <DeliveriesPanel
              profile={profile}
              vehicles={vehicles}
              deliveries={deliveries}
              requests={requests}
              warehouses={warehouses}
              emergencies={emergencies}
              roadClosures={roadClosures}
            />
          )}

          {activeTab === 'notifications' && (
            <NotificationsPanel profile={profile} notifications={notifications} />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsPanel
              emergencies={emergencies}
              requests={requests}
              inventory={inventory}
              deliveries={deliveries}
              warehouses={warehouses}
            />
          )}

          {activeTab === 'profile' && (
            <ProfilePanel
              profile={profile}
              email={email}
              onProfileUpdated={onProfileUpdated}
            />
          )}
        </main>
      </div>
    </div>
  );
}
