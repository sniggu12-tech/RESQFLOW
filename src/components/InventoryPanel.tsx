import React, { useState } from 'react';
import { Building, CheckCircle2, Plus, RefreshCw, ArrowRightLeft } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  createDeliveryTask,
  createInventoryItem,
  createWarehouse,
  updateInventoryQuantity,
  updateSupplyRequestStatus,
  verifyWarehouse,
} from '../lib/firestoreData.ts';
import type {
  InventoryItem,
  RoadClosure,
  SupplyCategory,
  SupplyRequest,
  UserProfile,
  Vehicle,
  Warehouse,
} from '../types/resqflow.ts';

interface InventoryPanelProps {
  profile: UserProfile;
  warehouses: Warehouse[];
  inventory: InventoryItem[];
  requests: SupplyRequest[];
  vehicles: Vehicle[];
  roadClosures: RoadClosure[];
}

export function InventoryPanel({
  profile,
  warehouses,
  inventory,
  requests,
  vehicles,
  roadClosures,
}: InventoryPanelProps) {
  const [whName, setWhName] = useState('');
  const [whRegion, setWhRegion] = useState('North Metro');
  const [whAddress, setWhAddress] = useState('');
  const [whLat, setWhLat] = useState('19.165');
  const [whLng, setWhLng] = useState('72.853');
  const [whCapacity, setWhCapacity] = useState('25000');
  const [whChannel, setWhChannel] = useState('OPS-DEPOT-01');

  const [invWarehouseId, setInvWarehouseId] = useState('');
  const [invCategory, setInvCategory] = useState<SupplyCategory>('water');
  const [invName, setInvName] = useState('');
  const [invQty, setInvQty] = useState('500');
  const [invUnit, setInvUnit] = useState('cans');
  const [invMin, setInvMin] = useState('150');
  const [invExpiry, setInvExpiry] = useState('2027-08-01');

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [matchingId, setMatchingId] = useState<string | null>(null);

  const isOfficerOrAdmin = profile.role === 'admin' || profile.role === 'officer';
  const canManageStock = isOfficerOrAdmin || profile.role === 'supplier';

  const handleAddWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await createWarehouse({
        name: whName,
        supplierUid: profile.uid,
        supplierName: profile.displayName,
        verified: isOfficerOrAdmin,
        region: whRegion,
        address: whAddress,
        lat: Number(whLat),
        lng: Number(whLng),
        capacityUnits: Number(whCapacity),
        dispatchChannel: whChannel,
      });
      setWhName('');
      setWhAddress('');
      setFeedback('Warehouse registered.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register warehouse.');
    }
  };

  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const targetWh = warehouses.find((w) => w.id === (invWarehouseId || warehouses[0]?.id));
    if (!targetWh) {
      setError('Register a warehouse before adding inventory.');
      return;
    }
    try {
      await createInventoryItem({
        warehouseId: targetWh.id,
        warehouseName: targetWh.name,
        supplierUid: profile.uid,
        category: invCategory,
        name: invName,
        quantity: Number(invQty),
        reservedQuantity: 0,
        unit: invUnit,
        minThreshold: Number(invMin),
        expiryDate: invExpiry,
      });
      setInvName('');
      setFeedback('Inventory batch saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add inventory.');
    }
  };

  const handleMatchAndQueueDelivery = async (req: SupplyRequest) => {
    setError(null);
    setFeedback(null);
    setMatchingId(req.id);
    try {
      const matchItem = inventory.find(
        (i) =>
          i.status !== 'expired' &&
          i.quantity - i.reservedQuantity > 0 &&
          (i.category === req.itemCategory ||
            i.name.toLowerCase().includes(req.itemName.toLowerCase().split(' ')[0])),
      );
      if (!matchItem) {
        throw new Error(`No available non-expired stock matches "${req.itemName}".`);
      }
      const wh = warehouses.find((w) => w.id === matchItem.warehouseId);
      const veh = vehicles.find((v) => v.status === 'available') || vehicles[0];
      if (!wh || !veh) {
        throw new Error('Both a warehouse and an available vehicle are required to stage delivery.');
      }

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
      const routeData = (await routeResp.json()) as {
        safeDistanceKm: number;
        etaMinutes: number;
        avoidedClosuresCount: number;
        routeSummary: string;
      };

      const qty = Math.min(req.quantityNeeded, Math.max(1, matchItem.quantity - matchItem.reservedQuantity));
      await createDeliveryTask({
        requestId: req.id,
        emergencyId: req.emergencyId,
        warehouseId: wh.id,
        vehicleId: veh.id,
        driverUid: veh.driverUid,
        driverName: veh.driverName,
        itemName: req.itemName,
        quantity: qty,
        originLat: wh.lat,
        originLng: wh.lng,
        destLat: req.lat,
        destLng: req.lng,
        routeSummary: routeData.routeSummary,
        avoidedClosuresCount: routeData.avoidedClosuresCount,
        distanceKm: routeData.safeDistanceKm,
        etaMinutes: routeData.etaMinutes,
        status: 'pending_approval',
      });

      if (isOfficerOrAdmin || profile.role === 'supplier') {
        await updateSupplyRequestStatus(req.id, 'allocated');
      }
      setFeedback(
        `Matched ${qty} ${req.unit} from ${wh.name} onto ${veh.vehicleNumber} (pending human authorization).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Supply matching failed.');
    } finally {
      setMatchingId(null);
    }
  };

  const filteredInventory = inventory.filter(
    (item) => categoryFilter === 'all' || item.category === categoryFilter,
  );
  const openRequests = requests.filter((r) => ['pending', 'approved'].includes(r.status));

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

      {canManageStock && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleAddWarehouse}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2">
              <Building className="w-4 h-4 text-[#0B1D3A] dark:text-slate-300" />
              <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
                Register Supplier Warehouse
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={whName}
                onChange={(e) => setWhName(e.target.value)}
                placeholder="Warehouse Name"
                className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <input
                type="text"
                required
                value={whRegion}
                onChange={(e) => setWhRegion(e.target.value)}
                placeholder="Region"
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <input
                type="text"
                required
                value={whChannel}
                onChange={(e) => setWhChannel(e.target.value)}
                placeholder="Dispatch Channel"
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <input
                type="text"
                required
                value={whAddress}
                onChange={(e) => setWhAddress(e.target.value)}
                placeholder="Physical Address"
                className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <input
                type="number"
                step="0.0001"
                required
                value={whLat}
                onChange={(e) => setWhLat(e.target.value)}
                placeholder="Lat"
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
              <input
                type="number"
                step="0.0001"
                required
                value={whLng}
                onChange={(e) => setWhLng(e.target.value)}
                placeholder="Lng"
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
              <input
                type="number"
                min={1}
                required
                value={whCapacity}
                onChange={(e) => setWhCapacity(e.target.value)}
                placeholder="Capacity Units"
                className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[#0B1D3A] hover:bg-slate-800 text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Warehouse</span>
            </button>
          </form>

          <form
            onSubmit={handleAddInventory}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5"
          >
            <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
              Add Essential Supply Batch
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={invWarehouseId || warehouses[0]?.id || ''}
                onChange={(e) => setInvWarehouseId(e.target.value)}
                className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {warehouses.length === 0 ? (
                  <option value="">Register a warehouse first</option>
                ) : (
                  warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.region})
                    </option>
                  ))
                )}
              </select>
              <select
                value={invCategory}
                onChange={(e) => setInvCategory(e.target.value as SupplyCategory)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="water">Water</option>
                <option value="food">Food</option>
                <option value="medicine">Medicine</option>
                <option value="blankets">Blankets</option>
                <option value="shelter">Shelter</option>
                <option value="equipment">Equipment</option>
              </select>
              <input
                type="text"
                required
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="Supply Item Name"
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <input
                type="number"
                min={0}
                required
                value={invQty}
                onChange={(e) => setInvQty(e.target.value)}
                placeholder="Quantity"
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
              <input
                type="text"
                required
                value={invUnit}
                onChange={(e) => setInvUnit(e.target.value)}
                placeholder="Unit (cans, boxes, kits)"
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <input
                type="number"
                min={0}
                required
                value={invMin}
                onChange={(e) => setInvMin(e.target.value)}
                placeholder="Shortage Threshold"
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
              <input
                type="date"
                value={invExpiry}
                onChange={(e) => setInvExpiry(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={warehouses.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>Add Supply Stock</span>
            </button>
          </form>
        </div>
      )}

      {/* Warehouses Directory */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white pb-3 border-b border-slate-200 dark:border-slate-800">
          Supplier Warehouses ({warehouses.length})
        </h3>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-4 font-medium">Depot Name</th>
                <th className="py-2 pr-4 font-medium">Supplier</th>
                <th className="py-2 pr-4 font-medium">Region</th>
                <th className="py-2 pr-4 font-medium text-right">Capacity</th>
                <th className="py-2 font-medium text-right">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {warehouses.map((wh) => (
                <tr key={wh.id}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-white">
                    {wh.name}
                  </td>
                  <td className="py-2.5 pr-4">{wh.supplierName}</td>
                  <td className="py-2.5 pr-4">{wh.region}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                    {wh.capacityUnits.toLocaleString()}
                  </td>
                  <td className="py-2.5 text-right">
                    {wh.verified ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified
                      </span>
                    ) : isOfficerOrAdmin ? (
                      <button
                        type="button"
                        onClick={() => verifyWarehouse(wh.id, true)}
                        className="px-2.5 py-1 rounded bg-[#0B1D3A] text-white text-[11px] font-medium hover:bg-slate-800"
                      >
                        Approve Hub
                      </button>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400">Pending Review</span>
                    )}
                  </td>
                </tr>
              ))}
              {warehouses.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No warehouses available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inventory Stock Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
            Essential Inventory &amp; Shortage Detection
          </h3>
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {['all', 'water', 'food', 'medicine', 'blankets', 'shelter', 'equipment'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                  categoryFilter === cat
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-4 font-medium">Supply Item</th>
                <th className="py-2 pr-4 font-medium">Warehouse</th>
                <th className="py-2 pr-4 font-medium text-right">Stock</th>
                <th className="py-2 pr-4 font-medium text-right">Min Alert</th>
                <th className="py-2 pr-4 font-medium">Expiry</th>
                <th className="py-2 pr-4 font-medium">State</th>
                <th className="py-2 font-medium text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredInventory.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-4">
                    <p className="font-semibold text-slate-900 dark:text-white">{item.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                      {item.category}
                    </p>
                  </td>
                  <td className="py-2.5 pr-4">{item.warehouseName}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                    {item.minThreshold}
                  </td>
                  <td className="py-2.5 pr-4 font-mono">{item.expiryDate || 'N/A'}</td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`font-semibold capitalize ${
                        item.status === 'available'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    {canManageStock && (
                      <button
                        type="button"
                        onClick={() => updateInventoryQuantity(item, item.quantity + 100)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>+100</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Supply-to-Request Matcher */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <ArrowRightLeft className="w-4 h-4 text-red-600" />
          <h3 className="font-display text-base font-semibold text-[#0B1D3A] dark:text-white">
            Match Available Supplies to Pending Requests
          </h3>
        </div>
        {openRequests.length === 0 ? (
          <p className="py-6 text-xs text-slate-500 dark:text-slate-400">
            No pending supply requests awaiting allocation.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 mt-2">
            {openRequests.map((req) => (
              <div key={req.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {req.itemName} · {req.quantityNeeded} {req.unit}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {req.organization} · {req.region} · Priority: {req.priority.toUpperCase()}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={matchingId === req.id}
                  onClick={() => handleMatchAndQueueDelivery(req)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B1D3A] hover:bg-slate-800 dark:bg-red-600 dark:hover:bg-red-700 text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {matchingId === req.id ? 'Matching Route...' : 'Match & Stage Delivery'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
