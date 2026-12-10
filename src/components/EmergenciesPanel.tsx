import React, { useState } from 'react';
import { CloudRain, Plus, Search } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  createEmergency,
  createSupplyRequest,
  updateEmergencyStatus,
  updateSupplyRequestStatus,
} from '../lib/firestoreData.ts';
import type {
  DisasterType,
  Emergency,
  EmergencyStatus,
  RequestPriority,
  RequestStatus,
  SeverityLevel,
  SupplyCategory,
  SupplyRequest,
  UserProfile,
} from '../types/resqflow.ts';

interface EmergenciesPanelProps {
  profile: UserProfile;
  emergencies: Emergency[];
  requests: SupplyRequest[];
}

export function EmergenciesPanel({ profile, emergencies, requests }: EmergenciesPanelProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  // New Emergency Form
  const [title, setTitle] = useState('');
  const [disasterType, setDisasterType] = useState<DisasterType>('flood');
  const [severity, setSeverity] = useState<SeverityLevel>('high');
  const [region, setRegion] = useState('Coastal Basin');
  const [lat, setLat] = useState('19.095');
  const [lng, setLng] = useState('72.885');
  const [affectedPop, setAffectedPop] = useState('3500');
  const [description, setDescription] = useState('');
  const [weatherAlert, setWeatherAlert] = useState('');
  const [weatherSource, setWeatherSource] = useState<string | null>(null);
  const [submittingEm, setSubmittingEm] = useState(false);

  // New Request Form
  const [reqEmergencyId, setReqEmergencyId] = useState('');
  const [itemCategory, setItemCategory] = useState<SupplyCategory>('water');
  const [itemName, setItemName] = useState('');
  const [quantityNeeded, setQuantityNeeded] = useState('250');
  const [unit, setUnit] = useState('cans');
  const [priority, setPriority] = useState<RequestPriority>('high');
  const [notes, setNotes] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isOfficerOrAdmin = profile.role === 'admin' || profile.role === 'officer';

  const handleFetchWeather = async () => {
    setError(null);
    try {
      const resp = await authFetch(
        `/api/weather/alerts?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
      );
      const data = (await resp.json()) as { advisory?: string; source?: string; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Weather lookup failed');
      setWeatherAlert(data.advisory || '');
      setWeatherSource(data.source || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch weather telemetry.');
    }
  };

  const handleCreateEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSubmittingEm(true);
    try {
      await createEmergency({
        title,
        disasterType,
        severity,
        region,
        lat: Number(lat),
        lng: Number(lng),
        affectedPopulation: Number(affectedPop),
        status: 'active',
        description,
        weatherAlert,
        reportedByUid: profile.uid,
      });
      setTitle('');
      setDescription('');
      setWeatherAlert('');
      setFeedback('Emergency incident logged and broadcast to command map.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to report emergency.');
    } finally {
      setSubmittingEm(false);
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const targetId = reqEmergencyId || emergencies[0]?.id;
    if (!targetId) {
      setError('Select or create an active emergency before submitting a supply request.');
      return;
    }
    const em = emergencies.find((item) => item.id === targetId);
    if (!em) return;

    setSubmittingReq(true);
    try {
      await createSupplyRequest({
        emergencyId: em.id,
        requesterUid: profile.uid,
        requesterName: profile.displayName,
        organization: profile.organization,
        itemCategory,
        itemName,
        quantityNeeded: Number(quantityNeeded),
        unit,
        priority,
        region: em.region,
        lat: em.lat,
        lng: em.lng,
        notes,
      });
      setItemName('');
      setNotes('');
      setFeedback('Emergency supply request queued for inventory matching.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit supply request.');
    } finally {
      setSubmittingReq(false);
    }
  };

  const filteredEmergencies = emergencies.filter((em) => {
    const matchesType = filterType === 'all' || em.disasterType === filterType;
    const matchesQuery =
      !searchTerm.trim() ||
      em.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      em.region.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesType && matchesQuery;
  });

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

      {/* Forms Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Report Emergency + Weather Telemetry */}
        <form
          onSubmit={handleCreateEmergency}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
              Report Emergency &amp; Weather Alert
            </h3>
            <button
              type="button"
              onClick={handleFetchWeather}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <CloudRain className="w-3.5 h-3.5 text-[#0B1D3A] dark:text-slate-200" />
              <span>Pull Live Weather</span>
            </button>
          </div>

          {weatherSource && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Source: {weatherSource}</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Incident Title (e.g. Harbor Road Flood)"
              className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <select
              value={disasterType}
              onChange={(e) => setDisasterType(e.target.value as DisasterType)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="flood">Flood</option>
              <option value="earthquake">Earthquake</option>
              <option value="cyclone">Cyclone</option>
              <option value="landslide">Landslide</option>
              <option value="wildfire">Wildfire</option>
              <option value="supply_disruption">Supply Disruption</option>
            </select>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="critical">Critical Severity</option>
              <option value="high">High Severity</option>
              <option value="moderate">Moderate Severity</option>
              <option value="low">Low Severity</option>
            </select>
            <input
              type="text"
              required
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder="Affected Region"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <input
              type="number"
              min={0}
              required
              value={affectedPop}
              onChange={(e) => setAffectedPop(e.target.value)}
              placeholder="Affected Population"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
            <input
              type="number"
              step="0.0001"
              required
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder="Latitude"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
            <input
              type="number"
              step="0.0001"
              required
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              placeholder="Longitude"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </div>

          <input
            type="text"
            value={weatherAlert}
            onChange={(e) => setWeatherAlert(e.target.value)}
            placeholder="Weather / Hydrology Alert Summary"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />

          <textarea
            rows={2}
            required
            minLength={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Situation assessment and immediate infrastructure damage..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />

          <button
            type="submit"
            disabled={submittingEm}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>{submittingEm ? 'Submitting...' : 'Log Emergency Incident'}</span>
          </button>
        </form>

        {/* Submit Emergency Supply Request */}
        <form
          onSubmit={handleCreateRequest}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
            Submit Emergency Supply Request
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={reqEmergencyId || emergencies[0]?.id || ''}
              onChange={(e) => setReqEmergencyId(e.target.value)}
              className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {emergencies.length === 0 ? (
                <option value="">No emergencies logged yet</option>
              ) : (
                emergencies.map((em) => (
                  <option key={em.id} value={em.id}>
                    {em.title} ({em.region})
                  </option>
                ))
              )}
            </select>

            <select
              value={itemCategory}
              onChange={(e) => setItemCategory(e.target.value as SupplyCategory)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="water">Water</option>
              <option value="food">Food</option>
              <option value="medicine">Medicine</option>
              <option value="blankets">Blankets</option>
              <option value="shelter">Shelter Kits</option>
              <option value="equipment">Rescue Equipment</option>
            </select>

            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as RequestPriority)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="critical">Critical Priority</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>

            <input
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Requested Item (e.g. Purified Water 20L)"
              className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />

            <input
              type="number"
              min={1}
              required
              value={quantityNeeded}
              onChange={(e) => setQuantityNeeded(e.target.value)}
              placeholder="Quantity"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
            <input
              type="text"
              required
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Unit (cans, kits, boxes)"
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Drop-off point instructions or medical cold-chain notes..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />

          <button
            type="submit"
            disabled={submittingReq || emergencies.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[#0B1D3A] hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-white transition-colors disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>{submittingReq ? 'Submitting...' : 'Submit Supply Request'}</span>
          </button>
        </form>
      </div>

      {/* Emergencies Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
            Active &amp; Historical Emergencies
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter region or title..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="all">All Disasters</option>
              <option value="flood">Flood</option>
              <option value="earthquake">Earthquake</option>
              <option value="cyclone">Cyclone</option>
              <option value="landslide">Landslide</option>
              <option value="wildfire">Wildfire</option>
              <option value="supply_disruption">Supply Disruption</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Incident</th>
                <th className="py-2.5 pr-4 font-medium">Type</th>
                <th className="py-2.5 pr-4 font-medium">Region</th>
                <th className="py-2.5 pr-4 font-medium text-right">Affected</th>
                <th className="py-2.5 pr-4 font-medium">Severity</th>
                <th className="py-2.5 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {filteredEmergencies.map((em) => (
                <tr key={em.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-slate-900 dark:text-white">{em.title}</p>
                    {em.weatherAlert && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {em.weatherAlert}
                      </p>
                    )}
                  </td>
                  <td className="py-3 pr-4 capitalize">{em.disasterType.replace('_', ' ')}</td>
                  <td className="py-3 pr-4">{em.region}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums">
                    {em.affectedPopulation.toLocaleString()}
                  </td>
                  <td className="py-3 pr-4 uppercase font-semibold text-red-600 dark:text-red-400">
                    {em.severity}
                  </td>
                  <td className="py-3 text-right">
                    {isOfficerOrAdmin ? (
                      <select
                        value={em.status}
                        onChange={(e) => updateEmergencyStatus(em.id, e.target.value as EmergencyStatus)}
                        className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="active">Active</option>
                        <option value="contained">Contained</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    ) : (
                      <span className="capitalize font-medium">{em.status}</span>
                    )}
                  </td>
                </tr>
              ))}
              {filteredEmergencies.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No matching emergency incidents found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Supply Requests Queue */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white pb-3 border-b border-slate-200 dark:border-slate-800">
          Emergency Supply Requests ({requests.length})
        </h3>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Requested Supply</th>
                <th className="py-2.5 pr-4 font-medium">Organization</th>
                <th className="py-2.5 pr-4 font-medium">Region</th>
                <th className="py-2.5 pr-4 font-medium text-right">Qty</th>
                <th className="py-2.5 pr-4 font-medium">Priority</th>
                <th className="py-2.5 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {requests.map((req) => (
                <tr key={req.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-slate-900 dark:text-white">{req.itemName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                      {req.itemCategory}
                    </p>
                  </td>
                  <td className="py-3 pr-4">{req.organization}</td>
                  <td className="py-3 pr-4">{req.region}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums">
                    {req.quantityNeeded} {req.unit}
                  </td>
                  <td className="py-3 pr-4 uppercase font-semibold">{req.priority}</td>
                  <td className="py-3 text-right">
                    {isOfficerOrAdmin ? (
                      <select
                        value={req.status}
                        onChange={(e) =>
                          updateSupplyRequestStatus(req.id, e.target.value as RequestStatus)
                        }
                        className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="allocated">Allocated</option>
                        <option value="in_transit">In Transit</option>
                        <option value="fulfilled">Fulfilled</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    ) : (
                      <span className="capitalize font-medium">{req.status.replace('_', ' ')}</span>
                    )}
                  </td>
                </tr>
              ))}
              {requests.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No supply requests submitted yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
