import { Download, FileText } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  Delivery,
  Emergency,
  InventoryItem,
  SupplyRequest,
  Warehouse,
} from '../types/resqflow.ts';

interface AnalyticsPanelProps {
  emergencies: Emergency[];
  requests: SupplyRequest[];
  inventory: InventoryItem[];
  deliveries: Delivery[];
  warehouses: Warehouse[];
}

const CHART_COLORS = ['#0B1D3A', '#DC2626', '#0284C7', '#D97706', '#16A34A', '#475569'];

export function AnalyticsPanel({
  emergencies,
  requests,
  inventory,
  deliveries,
  warehouses,
}: AnalyticsPanelProps) {
  const categories = ['water', 'food', 'medicine', 'blankets', 'shelter', 'equipment'] as const;
  const supplyVsDemandData = categories.map((cat) => ({
    category: cat.charAt(0).toUpperCase() + cat.slice(1),
    available: inventory
      .filter((i) => i.category === cat && i.status !== 'expired')
      .reduce((s, i) => s + Math.max(0, i.quantity - i.reservedQuantity), 0),
    requested: requests
      .filter((r) => r.itemCategory === cat)
      .reduce((s, r) => s + r.quantityNeeded, 0),
  }));

  const deliveryStatusCounts = [
    { name: 'Delivered', value: deliveries.filter((d) => d.status === 'delivered').length },
    { name: 'In Transit', value: deliveries.filter((d) => d.status === 'in_transit').length },
    { name: 'Authorized', value: deliveries.filter((d) => d.status === 'authorized').length },
    { name: 'Pending Approval', value: deliveries.filter((d) => d.status === 'pending_approval').length },
  ].filter((d) => d.value > 0);

  const totalSuppliedUnits = deliveries
    .filter((d) => d.status === 'delivered')
    .reduce((s, d) => s + d.quantity, 0);
  const avgEta = deliveries.length
    ? Math.round(deliveries.reduce((s, d) => s + d.etaMinutes, 0) / deliveries.length)
    : 0;
  const shortagesCount = inventory.filter((i) => i.status !== 'available').length;
  const pendingReqCount = requests.filter((r) => r.status === 'pending').length;

  const supplierPerformance = warehouses.map((wh) => {
    const stockItems = inventory.filter((i) => i.warehouseId === wh.id);
    const totalUnits = stockItems.reduce((s, i) => s + i.quantity, 0);
    const completedDeliveries = deliveries.filter(
      (d) => d.warehouseId === wh.id && d.status === 'delivered',
    ).length;
    return {
      warehouse: wh.name,
      region: wh.region,
      verified: wh.verified ? 'Verified' : 'Pending',
      totalUnits,
      completedDeliveries,
    };
  });

  const handleExportCSV = () => {
    const rows = [
      ['Section', 'Name / Item', 'Region / Warehouse', 'Metric', 'Status'],
      ...emergencies.map((e) => [
        'Emergency',
        e.title,
        e.region,
        `${e.affectedPopulation} affected`,
        e.status,
      ]),
      ...inventory.map((i) => [
        'Inventory',
        i.name,
        i.warehouseName,
        `${i.quantity} ${i.unit}`,
        i.status,
      ]),
      ...deliveries.map((d) => [
        'Delivery',
        d.itemName,
        d.driverName,
        `${d.quantity} units (${d.distanceKm} km)`,
        d.status,
      ]),
    ];

    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `resqflow_report_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('RESQFLOW AI — Operational Relief Report', 14, 18);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 25);
    doc.text(
      `Emergencies: ${emergencies.length} | Pending Requests: ${pendingReqCount} | Delivered Units: ${totalSuppliedUnits} | Shortages: ${shortagesCount}`,
      14,
      32,
    );

    autoTable(doc, {
      startY: 38,
      head: [['Emergency Incident', 'Type', 'Region', 'Affected', 'Severity', 'Status']],
      body: emergencies.map((e) => [
        e.title,
        e.disasterType,
        e.region,
        e.affectedPopulation.toLocaleString(),
        e.severity,
        e.status,
      ]),
    });

    autoTable(doc, {
      head: [['Delivery Item', 'Driver', 'Quantity', 'Distance (km)', 'ETA (min)', 'Status']],
      body: deliveries.map((d) => [
        d.itemName,
        d.driverName,
        String(d.quantity),
        String(d.distanceKm),
        String(d.etaMinutes),
        d.status,
      ]),
    });

    doc.save(`resqflow_report_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  return (
    <div className="space-y-6">
      {/* Header + Export Actions */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-bold text-[#0B1D3A] dark:text-white">
            Operational Analytics &amp; Performance Reports
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Track disaster volume, supply fulfillment, shortages, delivery SLAs, and supplier
            readiness.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          ['Total Emergencies', emergencies.length],
          ['Supplies Distributed', `${totalSuppliedUnits.toLocaleString()} units`],
          ['Pending Requests', pendingReqCount],
          ['Supply Shortages', shortagesCount],
          ['Avg Delivery ETA', `${avgEta} min`],
        ].map(([label, val]) => (
          <div
            key={String(label)}
            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#0B1D3A] dark:text-white tabular-nums">
              {val}
            </p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h4 className="font-display text-sm font-semibold text-[#0B1D3A] dark:text-white mb-4">
            Available Stock vs. Requested Demand by Category
          </h4>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={supplyVsDemandData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="available" name="Available Stock" fill="#0B1D3A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="requested" name="Requested" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h4 className="font-display text-sm font-semibold text-[#0B1D3A] dark:text-white mb-4">
            Delivery Execution Breakdown
          </h4>
          {deliveryStatusCounts.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-xs text-slate-500">
              No delivery dispatches recorded yet.
            </div>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deliveryStatusCounts}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={88}
                    label
                  >
                    {deliveryStatusCounts.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Supplier Performance Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h4 className="font-display text-sm font-semibold text-[#0B1D3A] dark:text-white pb-3 border-b border-slate-200 dark:border-slate-800">
          Supplier &amp; Warehouse Performance
        </h4>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-4 font-medium">Warehouse</th>
                <th className="py-2 pr-4 font-medium">Region</th>
                <th className="py-2 pr-4 font-medium">Verification</th>
                <th className="py-2 pr-4 font-medium text-right">Stock Units</th>
                <th className="py-2 font-medium text-right">Completed Deliveries</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {supplierPerformance.map((row) => (
                <tr key={row.warehouse}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-white">
                    {row.warehouse}
                  </td>
                  <td className="py-2.5 pr-4">{row.region}</td>
                  <td className="py-2.5 pr-4">{row.verified}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                    {row.totalUnits.toLocaleString()}
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums">
                    {row.completedDeliveries}
                  </td>
                </tr>
              ))}
              {supplierPerformance.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No warehouses available to benchmark.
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
