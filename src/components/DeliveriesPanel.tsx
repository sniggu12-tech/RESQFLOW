import React, { useState } from 'react';
import { Truck, CheckCircle2, Navigation, Plus } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  createDeliveryTask,
  createNotification,
  createVehicle,
  updateDeliveryStatus,
  updateSupplyRequestStatus,
  updateVehicleTelemetry,
} from '../lib/firestoreData.ts';
import type {
  Delivery,
  DeliveryStatus,
  Emergency,
  RoadClosure,
  SupplyRequest,
  UserProfile,
  Vehicle,
  VehicleType,
  Warehouse,
} from '../types/resqflow.ts';

interface DeliveriesPanelProps {
  profile: UserProfile;
  vehicles: Vehicle[];
  deliveries: Delivery[];
  requests: SupplyRequest[];
  warehouses: Warehouse[];
  emergencies: Emergency[];
  roadClosures: RoadClosure[];
}

export function DeliveriesPanel({
  profile,
  vehicles,
  deliveries,
  requests,
  warehouses,
  emergencies,
  roadClosures,
}: DeliveriesPanelProps) {
  const [vehNumber, setVehNumber] = useState('');
  const [vehType, setVehType] = useState<VehicleType>('heavy_truck');
  const [capacityKg, setCapacityKg] = useState('8000');
  const [vehLat, setVehLat] = useState('19.166');
  const [vehLng, setVehLng] = useState('72.852');

  const [assignReqId, setAssignReqId] = useState('');
  const [assignWhId, setAssignWhId] = useState('');
  const [assignVehId, setAssignVehId] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isOfficerOrAdmin = profile.role === 'admin' || profile.role === 'officer';
  const canRegisterVehicle = isOfficerOrAdmin || profile.role === 'driver';

  const handleRegisterVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await createVehicle({
        driverUid: profile.uid,
        driverName: profile.displayName,
        vehicleNumber: vehNumber,
        vehicleType: vehType,
        capacityKg: Number(capacityKg),
        currentLat: Number(vehLat),
        currentLng: Number(vehLng),
        status: 'available',
      });
      setVehNumber('');
      setFeedback('Vehicle registered to active fleet.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register vehicle.');
    }
  };

  const handleAssignDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const req = requests.find((r) => r.id === (assignReqId || requests[0]?.id));
    const wh = warehouses.find((w) => w.id === (assignWhId || warehouses[0]?.id));
    const veh = vehicles.find((v) => v.id === (assignVehId || vehicles[0]?.id));
    if (!req || !wh || !veh) {
      setError('Request, warehouse, and vehicle are all required.');
      return;
    }

    try {
      const routeResp = await authFetch('/api/routes/calculate', {
        method: 'POST',
        body: JSON.stringify({
          originLat: wh.lat,
          originLng: wh.lng,
          destLat: req.lat,
          destLng: req.lng,
          closures: roadClosures,
        }),
      });
      const route = (await routeResp.json()) as {
        safeDistanceKm: number;
        etaMinutes: number;
        avoidedClosuresCount: number;
        routeSummary: string;
      };

      const status: DeliveryStatus = isOfficerOrAdmin ? 'authorized' : 'pending_approval';
      await createDeliveryTask({
        requestId: req.id,
        emergencyId: req.emergencyId,
        warehouseId: wh.id,
        vehicleId: veh.id,
        driverUid: veh.driverUid,
        driverName: veh.driverName,
        itemName: req.itemName,
        quantity: req.quantityNeeded,
        originLat: wh.lat,
        originLng: wh.lng,
        destLat: req.lat,
        destLng: req.lng,
        routeSummary: route.routeSummary,
        avoidedClosuresCount: route.avoidedClosuresCount,
        distanceKm: route.safeDistanceKm,
        etaMinutes: route.etaMinutes,
        status,
        approvedByUid: isOfficerOrAdmin ? profile.uid : '',
      });
      setFeedback(`Delivery queued (${status.replace('_', ' ')}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign delivery.');
    }
  };

  const handleAdvanceDelivery = async (del: Delivery, nextStatus: DeliveryStatus) => {
    setError(null);
    setFeedback(null);
    try {
      await updateDeliveryStatus(
        del.id,
        nextStatus,
        nextStatus === 'authorized' ? profile.uid : undefined,
      );

      const veh = vehicles.find((v) => v.id === del.vehicleId);
      if (veh) {
        if (nextStatus === 'in_transit') {
          const midLat = Number(((del.originLat + del.destLat) / 2).toFixed(5));
          const midLng = Number(((del.originLng + del.destLng) / 2).toFixed(5));
          await updateVehicleTelemetry(veh.id, midLat, midLng, 'dispatched');
        } else if (nextStatus === 'delivered') {
          await updateVehicleTelemetry(veh.id, del.destLat, del.destLng, 'available');
          if (isOfficerOrAdmin) {
            await updateSupplyRequestStatus(del.requestId, 'fulfilled');
          }
        }
      }

      // Send multi-channel notifications
      const title = `Delivery ${nextStatus.replace('_', ' ').toUpperCase()}: ${del.itemName}`;
      const message = `${del.driverName} (${del.quantity} units) is now ${nextStatus.replace('_', ' ')}. ETA: ${del.etaMinutes} min.`;

      await createNotification({
        recipientUid: del.driverUid,
        channel: 'in_app',
        title,
        message,
        severity: nextStatus === 'delivered' ? 'success' : 'info',
        deliveryId: del.id,
        emergencyId: del.emergencyId,
      });

      await authFetch('/api/notifications/dispatch', {
        method: 'POST',
        body: JSON.stringify({
          channel: 'sms',
          title,
          message,
        }),
      });

      setFeedback(`Delivery updated to ${nextStatus.replace('_', ' ')} and alerts logged.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update delivery status.');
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Register Vehicle */}
        {canRegisterVehicle && (
          <form
            onSubmit={handleRegisterVehicle}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#0B1D3A] dark:text-slate-300" />
              <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
                Register Vehicle &amp; Driver
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={vehNumber}
                onChange={(e) => setVehNumber(e.target.value)}
                placeholder="Vehicle Callsign (e.g. RQ-TR-308)"
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <select
                value={vehType}
                onChange={(e) => setVehType(e.target.value as VehicleType)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="heavy_truck">Heavy Relief Truck</option>
                <option value="4x4_utility">4x4 Utility Convoy</option>
                <option value="ambulance">Medical Ambulance</option>
                <option value="refrigerated_van">Cold-Chain Van</option>
                <option value="rescue_boat">Flood Rescue Boat</option>
              </select>
              <input
                type="number"
                min={100}
                required
                value={capacityKg}
                onChange={(e) => setCapacityKg(e.target.value)}
                placeholder="Capacity (kg)"
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={vehLat}
                  onChange={(e) => setVehLat(e.target.value)}
                  placeholder="Lat"
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={vehLng}
                  onChange={(e) => setVehLng(e.target.value)}
                  placeholder="Lng"
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[#0B1D3A] hover:bg-slate-800 text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Register Fleet Unit</span>
            </button>
          </form>
        )}

        {/* Assign Delivery Task */}
        <form
          onSubmit={handleAssignDelivery}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2">
            <Navigation className="w-4 h-4 text-red-600" />
            <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
              Assign Delivery Task
            </h3>
          </div>
          <div className="space-y-3">
            <select
              value={assignReqId || requests[0]?.id || ''}
              onChange={(e) => setAssignReqId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {requests.length === 0 ? (
                <option value="">No requests logged</option>
              ) : (
                requests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.itemName} ({r.quantityNeeded} {r.unit}) — {r.region}
                  </option>
                ))
              )}
            </select>
            <select
              value={assignWhId || warehouses[0]?.id || ''}
              onChange={(e) => setAssignWhId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {warehouses.length === 0 ? (
                <option value="">No warehouses available</option>
              ) : (
                warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))
              )}
            </select>
            <select
              value={assignVehId || vehicles[0]?.id || ''}
              onChange={(e) => setAssignVehId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {vehicles.length === 0 ? (
                <option value="">No vehicles registered</option>
              ) : (
                vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vehicleNumber} · {v.driverName} ({v.status})
                  </option>
                ))
              )}
            </select>
          </div>
          <button
            type="submit"
            disabled={requests.length === 0 || warehouses.length === 0 || vehicles.length === 0}
            className="px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors disabled:opacity-50"
          >
            {isOfficerOrAdmin ? 'Authorize & Dispatch' : 'Queue for Officer Approval'}
          </button>
        </form>
      </div>

      {/* Deliveries Tracking Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white pb-3 border-b border-slate-200 dark:border-slate-800">
          Delivery Progress &amp; Human Authorization ({deliveries.length})
        </h3>

        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-4 font-medium">Cargo</th>
                <th className="py-2 pr-4 font-medium">Driver</th>
                <th className="py-2 pr-4 font-medium">Route</th>
                <th className="py-2 pr-4 font-medium text-right">Distance / ETA</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {deliveries.map((del) => {
                const emName = emergencies.find((e) => e.id === del.emergencyId)?.region || '';
                const canDriverAdvance = del.driverUid === profile.uid || isOfficerOrAdmin;
                return (
                  <tr key={del.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {del.itemName} ({del.quantity})
                      </p>
                      <p className="text-[11px] text-slate-500">{emName}</p>
                    </td>
                    <td className="py-3 pr-4">{del.driverName}</td>
                    <td className="py-3 pr-4 max-w-xs truncate">{del.routeSummary}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">
                      {del.distanceKm} km · {del.etaMinutes} min
                    </td>
                    <td className="py-3 pr-4 font-semibold capitalize">
                      {del.status.replace('_', ' ')}
                    </td>
                    <td className="py-3 text-right space-x-2 whitespace-nowrap">
                      {del.status === 'pending_approval' && isOfficerOrAdmin && (
                        <button
                          type="button"
                          onClick={() => handleAdvanceDelivery(del, 'authorized')}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white font-medium hover:bg-emerald-700"
                        >
                          Authorize
                        </button>
                      )}
                      {del.status === 'authorized' && canDriverAdvance && (
                        <button
                          type="button"
                          onClick={() => handleAdvanceDelivery(del, 'in_transit')}
                          className="px-2.5 py-1 rounded bg-[#0B1D3A] text-white font-medium hover:bg-slate-800"
                        >
                          Start Transit
                        </button>
                      )}
                      {del.status === 'in_transit' && canDriverAdvance && (
                        <button
                          type="button"
                          onClick={() => handleAdvanceDelivery(del, 'delivered')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white font-medium hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Confirm Delivered</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {deliveries.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No deliveries staged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fleet Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white pb-3 border-b border-slate-200 dark:border-slate-800">
          Registered Fleet Units ({vehicles.length})
        </h3>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-4 font-medium">Callsign</th>
                <th className="py-2 pr-4 font-medium">Driver</th>
                <th className="py-2 pr-4 font-medium">Type</th>
                <th className="py-2 pr-4 font-medium text-right">Payload</th>
                <th className="py-2 pr-4 font-medium">Coordinates</th>
                <th className="py-2 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {vehicles.map((v) => (
                <tr key={v.id}>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900 dark:text-white">
                    {v.vehicleNumber}
                  </td>
                  <td className="py-2.5 pr-4">{v.driverName}</td>
                  <td className="py-2.5 pr-4 capitalize">{v.vehicleType.replace('_', ' ')}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                    {v.capacityKg.toLocaleString()} kg
                  </td>
                  <td className="py-2.5 pr-4 font-mono tabular-nums">
                    {v.currentLat.toFixed(4)}, {v.currentLng.toFixed(4)}
                  </td>
                  <td className="py-2.5 text-right capitalize font-medium">{v.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
