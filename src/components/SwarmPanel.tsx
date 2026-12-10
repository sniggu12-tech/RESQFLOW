import { useState } from 'react';
import { Cpu, CheckCircle2, XCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import {
  createDeliveryTask,
  createNotification,
  decideAgentPlan,
  saveAgentPlan,
  updateSupplyRequestStatus,
} from '../lib/firestoreData.ts';
import type {
  AgentPlan,
  AgentRecommendation,
  AgentReport,
  Emergency,
  InventoryItem,
  RoadClosure,
  SupplyRequest,
  UserProfile,
  Vehicle,
  Warehouse,
} from '../types/resqflow.ts';

interface SwarmPanelProps {
  profile: UserProfile;
  emergencies: Emergency[];
  requests: SupplyRequest[];
  warehouses: Warehouse[];
  inventory: InventoryItem[];
  vehicles: Vehicle[];
  roadClosures: RoadClosure[];
  agentPlans: AgentPlan[];
}

export function SwarmPanel({
  profile,
  emergencies,
  requests,
  warehouses,
  inventory,
  vehicles,
  roadClosures,
  agentPlans,
}: SwarmPanelProps) {
  const [selectedEmId, setSelectedEmId] = useState('');
  const [running, setRunning] = useState(false);
  const [authorizingId, setAuthorizingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isOfficerOrAdmin = profile.role === 'admin' || profile.role === 'officer';

  const handleRunSwarm = async () => {
    const targetEm = emergencies.find((e) => e.id === (selectedEmId || emergencies[0]?.id));
    if (!targetEm) {
      setError('Log or load at least one emergency incident before running the AI Swarm.');
      return;
    }

    setRunning(true);
    setError(null);
    setFeedback(null);
    try {
      const resp = await authFetch('/api/agents/orchestrate', {
        method: 'POST',
        body: JSON.stringify({
          emergency: targetEm,
          requests,
          warehouses,
          inventory,
          vehicles,
          roadClosures,
        }),
      });
      const data = (await resp.json()) as {
        orchestratorSummary: string;
        agentReports: AgentReport[];
        recommendations: AgentRecommendation[];
        providerUsed: string;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'AI Swarm failed.');

      await saveAgentPlan({
        emergencyId: targetEm.id,
        triggeredByUid: profile.uid,
        orchestratorSummary: data.orchestratorSummary,
        agentReports: data.agentReports,
        recommendations: data.recommendations,
        status: 'awaiting_human_approval',
        providerUsed: data.providerUsed,
      });

      setFeedback(
        `8-Agent Swarm completed via ${data.providerUsed}. Plan queued for human authorization.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to execute multi-agent swarm.');
    } finally {
      setRunning(false);
    }
  };

  const handleAuthorizePlan = async (plan: AgentPlan, decision: 'approved' | 'rejected') => {
    setError(null);
    setFeedback(null);
    setAuthorizingId(plan.id);
    try {
      await decideAgentPlan(plan.id, decision, profile.uid);

      if (decision === 'approved') {
        const em = emergencies.find((e) => e.id === plan.emergencyId);
        for (const rec of plan.recommendations) {
          const wh = warehouses.find((w) => w.id === rec.warehouseId);
          const veh = vehicles.find((v) => v.id === rec.vehicleId);
          const req = requests.find((r) => r.id === rec.requestId);
          if (!wh || !veh || !req || !em) continue;

          await createDeliveryTask({
            requestId: req.id,
            emergencyId: em.id,
            warehouseId: wh.id,
            vehicleId: veh.id,
            driverUid: veh.driverUid,
            driverName: veh.driverName,
            itemName: rec.itemName,
            quantity: rec.quantity,
            originLat: wh.lat,
            originLng: wh.lng,
            destLat: req.lat,
            destLng: req.lng,
            routeSummary: rec.routeSummary,
            avoidedClosuresCount: rec.avoidedClosuresCount,
            distanceKm: rec.distanceKm,
            etaMinutes: rec.etaMinutes,
            status: 'authorized',
            approvedByUid: profile.uid,
          });
          await updateSupplyRequestStatus(req.id, 'allocated');
        }

        await createNotification({
          recipientUid: profile.uid,
          channel: 'in_app',
          title: 'AI Response Plan Authorized',
          message: `Approved ${plan.recommendations.length} dispatch(es) for emergency plan ${plan.id}.`,
          severity: 'success',
          emergencyId: plan.emergencyId,
        });
        setFeedback('Plan approved. Authorized deliveries have been dispatched to fleet queues.');
      } else {
        setFeedback('AI response plan rejected by human commander.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authorization update failed.');
    } finally {
      setAuthorizingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Orchestrator Trigger Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-red-600" />
            <h3 className="font-display text-lg font-bold text-[#0B1D3A] dark:text-white">
              8-Agent Autonomous Logistics Swarm
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Coordinates Emergency Monitoring, Inventory, Demand Prediction, Route Intelligence,
            Logistics, Resource Allocation, Communication, and Central Orchestrator agents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <select
            value={selectedEmId || emergencies[0]?.id || ''}
            onChange={(e) => setSelectedEmId(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            {emergencies.length === 0 ? (
              <option value="">No emergencies available</option>
            ) : (
              emergencies.map((em) => (
                <option key={em.id} value={em.id}>
                  {em.title} ({em.severity.toUpperCase()})
                </option>
              ))
            )}
          </select>

          <button
            type="button"
            disabled={running || emergencies.length === 0}
            onClick={handleRunSwarm}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {running ? 'Coordinating 8 Agents...' : 'Run Multi-Agent Plan'}
          </button>
        </div>
      </div>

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

      {agentPlans.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            No multi-agent response plans generated yet.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Select an emergency incident above and click &ldquo;Run Multi-Agent Plan&rdquo;.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {agentPlans.map((plan) => (
            <div
              key={plan.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#0B1D3A] dark:text-white">
                      {plan.providerUsed}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase font-semibold text-red-600 dark:text-red-400">
                      {plan.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                    {plan.orchestratorSummary}
                  </p>
                </div>

                {plan.status === 'awaiting_human_approval' && (
                  <div className="flex items-center gap-2 shrink-0">
                    {isOfficerOrAdmin ? (
                      <>
                        <button
                          type="button"
                          disabled={authorizingId === plan.id}
                          onClick={() => handleAuthorizePlan(plan, 'approved')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Authorize &amp; Dispatch</span>
                        </button>
                        <button
                          type="button"
                          disabled={authorizingId === plan.id}
                          onClick={() => handleAuthorizePlan(plan, 'rejected')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-medium">
                        <ShieldCheck className="w-4 h-4" />
                        Awaiting Officer / Admin Approval
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* 8 Specialist Agent Reports */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {plan.agentReports.map((rep) => (
                  <div
                    key={rep.agentName}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums">{rep.confidenceScore}% conf</span>
                        <span
                          className={
                            rep.status === 'warning'
                              ? 'text-amber-600 dark:text-amber-400 font-semibold'
                              : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          }
                        >
                          {rep.status.toUpperCase()}
                        </span>
                      </div>
                      <p className="mt-1.5 font-display text-xs font-bold text-[#0B1D3A] dark:text-white">
                        {rep.agentName}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {rep.findings}
                      </p>
                    </div>
                    <p className="mt-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                      <ArrowRight className="w-3 h-3" />
                      <span>Handoff: {rep.handoffTo}</span>
                    </p>
                  </div>
                ))}
              </div>

              {/* Recommended Dispatches */}
              {plan.recommendations.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                    Proposed Resource Allocations ({plan.recommendations.length})
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                          <th className="py-2 pr-4 font-medium">Item</th>
                          <th className="py-2 pr-4 font-medium text-right">Qty</th>
                          <th className="py-2 pr-4 font-medium">Source Warehouse</th>
                          <th className="py-2 pr-4 font-medium">Vehicle</th>
                          <th className="py-2 pr-4 font-medium text-right">Distance</th>
                          <th className="py-2 font-medium text-right">ETA</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {plan.recommendations.map((rec, idx) => (
                          <tr key={`${rec.requestId}-${idx}`}>
                            <td className="py-2 pr-4 font-semibold text-slate-900 dark:text-white">
                              {rec.itemName}
                            </td>
                            <td className="py-2 pr-4 text-right font-mono tabular-nums">
                              {rec.quantity}
                            </td>
                            <td className="py-2 pr-4">{rec.warehouseName}</td>
                            <td className="py-2 pr-4 font-mono">{rec.vehicleNumber}</td>
                            <td className="py-2 pr-4 text-right font-mono tabular-nums">
                              {rec.distanceKm} km
                            </td>
                            <td className="py-2 text-right font-mono tabular-nums">
                              {rec.etaMinutes} min
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
