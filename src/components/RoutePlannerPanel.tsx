import React, { useState } from 'react';
import { Navigation, ShieldAlert, Plus } from 'lucide-react';
import { LeafletMapView } from './LeafletMapView.tsx';
import { authFetch } from '../lib/firebase.ts';
import { createRoadClosure, toggleRoadClosure } from '../lib/firestoreData.ts';
import type {
  ClosureSeverity,
  Delivery,
  Emergency,
  RoadClosure,
  RouteCalculationResult,
  UserProfile,
  Vehicle,
  Warehouse,
} from '../types/resqflow.ts';

interface RoutePlannerPanelProps {
  profile: UserProfile;
  emergencies: Emergency[];
  warehouses: Warehouse[];
  vehicles: Vehicle[];
  roadClosures: RoadClosure[];
  deliveries: Delivery[];
}

export function RoutePlannerPanel({
  profile,
  emergencies,
  warehouses,
  vehicles,
  roadClosures,
  deliveries,
}: RoutePlannerPanelProps) {
  const [selectedWhId, setSelectedWhId] = useState('');
  const [selectedEmId, setSelectedEmId] = useState('');
  const [routeResult, setRouteResult] = useState<RouteCalculationResult | null>(null);
  const [calculating, setCalculating] = useState(false);

  // Closure Form
  const [rcName, setRcName] = useState('');
  const [rcReason, setRcReason] = useState('');
  const [rcSeverity, setRcSeverity] = useState<ClosureSeverity>('flooded');
  const [rcLat, setRcLat] = useState('19.122');
  const [rcLng, setRcLng] = useState('72.872');
  const [rcRadius, setRcRadius] = useState('2.5');

  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleCalculateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const wh = warehouses.find((w) => w.id === (selectedWhId || warehouses[0]?.id));
    const em = emergencies.find((item) => item.id === (selectedEmId || emergencies[0]?.id));
    if (!wh || !em) {
      setError('Select both an origin warehouse and a destination emergency.');
      return;
    }

    setCalculating(true);
    try {
      const resp = await authFetch('/api/routes/calculate', {
        method: 'POST',
        body: JSON.stringify({
          originLat: wh.lat,
          originLng: wh.lng,
          destLat: em.lat,
          destLng: em.lng,
          closures: roadClosures,
        }),
      });
      const data = (await resp.json()) as RouteCalculationResult & { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Route calculation failed.');
      setRouteResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compute safe route.');
    } finally {
      setCalculating(false);
    }
  };

  const handleAddClosure = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await createRoadClosure({
        name: rcName,
        reason: rcReason,
        severity: rcSeverity,
        lat: Number(rcLat),
        lng: Number(rcLng),
        radiusKm: Number(rcRadius),
        reportedByUid: profile.uid,
        active: true,
      });
      setRcName('');
      setRcReason('');
      setFeedback('Road closure added to live tactical map.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to report road closure.');
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {/* Interactive Map */}
      <LeafletMapView
        emergencies={emergencies}
        warehouses={warehouses}
        vehicles={vehicles}
        roadClosures={roadClosures}
        deliveries={deliveries}
        plannedWaypoints={routeResult?.waypoints}
        heightClass="h-[460px]"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Route Intelligence Calculator */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Navigation className="w-4 h-4 text-[#0B1D3A] dark:text-slate-300" />
            <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
              Safe Delivery Route Calculator
            </h3>
          </div>

          <form onSubmit={handleCalculateRoute} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Origin Warehouse Depot
              </label>
              <select
                value={selectedWhId || warehouses[0]?.id || ''}
                onChange={(e) => setSelectedWhId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.region})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Target Emergency Zone
              </label>
              <select
                value={selectedEmId || emergencies[0]?.id || ''}
                onChange={(e) => setSelectedEmId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {emergencies.map((em) => (
                  <option key={em.id} value={em.id}>
                    {em.title} ({em.region})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={calculating || warehouses.length === 0 || emergencies.length === 0}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors disabled:opacity-50"
            >
              {calculating ? 'Computing Corridor...' : 'Compute Bypass Route'}
            </button>
          </form>

          {routeResult && (
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
              <p className="text-xs font-semibold text-[#0B1D3A] dark:text-white">
                {routeResult.routeSummary}
              </p>
              <div className="grid grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Safe Distance</span>
                  <p className="font-mono font-semibold tabular-nums">{routeResult.safeDistanceKm} km</p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Estimated Time</span>
                  <p className="font-mono font-semibold tabular-nums">{routeResult.etaMinutes} min</p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Avoided Closures</span>
                  <p className="font-mono font-semibold tabular-nums">
                    {routeResult.avoidedClosuresCount}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Report Road Closure */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
              Report &amp; Monitor Road Closures
            </h3>
          </div>

          <form onSubmit={handleAddClosure} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={rcName}
              onChange={(e) => setRcName(e.target.value)}
              placeholder="Corridor / Bridge Name"
              className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <select
              value={rcSeverity}
              onChange={(e) => setRcSeverity(e.target.value as ClosureSeverity)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="flooded">Flooded</option>
              <option value="blocked">Blocked</option>
              <option value="restricted">Restricted</option>
            </select>
            <input
              type="number"
              step="0.5"
              min={0.5}
              required
              value={rcRadius}
              onChange={(e) => setRcRadius(e.target.value)}
              placeholder="Impact Radius (km)"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
            <input
              type="number"
              step="0.0001"
              required
              value={rcLat}
              onChange={(e) => setRcLat(e.target.value)}
              placeholder="Latitude"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
            <input
              type="number"
              step="0.0001"
              required
              value={rcLng}
              onChange={(e) => setRcLng(e.target.value)}
              placeholder="Longitude"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
            <input
              type="text"
              required
              value={rcReason}
              onChange={(e) => setRcReason(e.target.value)}
              placeholder="Hazard Reason"
              className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[#0B1D3A] hover:bg-slate-800 text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Log Road Closure</span>
            </button>
          </form>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 pt-2">
            {roadClosures.map((rc) => (
              <div key={rc.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{rc.name}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {rc.severity.toUpperCase()} · {rc.radiusKm} km · {rc.reason}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleRoadClosure(rc.id, !rc.active)}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-medium shrink-0"
                >
                  {rc.active ? 'Mark Cleared' : 'Re-Activate'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
