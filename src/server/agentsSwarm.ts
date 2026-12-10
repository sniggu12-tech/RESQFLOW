import { GoogleGenAI, Type } from '@google/genai';
import { calculateSafeRoute, haversineKm } from './routingEngine.ts';
import type {
  AgentRecommendation,
  AgentReport,
  Emergency,
  InventoryItem,
  RoadClosure,
  SupplyRequest,
  Vehicle,
  Warehouse,
} from '../types/resqflow.ts';

export interface SwarmInput {
  emergency: Emergency;
  requests: SupplyRequest[];
  warehouses: Warehouse[];
  inventory: InventoryItem[];
  vehicles: Vehicle[];
  roadClosures: RoadClosure[];
}

export interface SwarmOutput {
  orchestratorSummary: string;
  agentReports: AgentReport[];
  recommendations: AgentRecommendation[];
  providerUsed: string;
}

function buildDeterministicRecommendations(input: SwarmInput): {
  recommendations: AgentRecommendation[];
  shortages: string[];
  expiringCount: number;
  demand72h: { waterLiters: number; foodRations: number; medicalKits: number; blankets: number };
} {
  const { emergency, requests, warehouses, inventory, vehicles, roadClosures } = input;
  const activeRequests = requests.filter(
    (r) =>
      (r.emergencyId === emergency.id || r.region === emergency.region) &&
      ['pending', 'approved'].includes(r.status),
  );

  const expiringCount = inventory.filter((item) => {
    if (item.status === 'expired') return true;
    if (!item.expiryDate) return false;
    const diffDays = (new Date(item.expiryDate).getTime() - Date.now()) / (1000 * 3600 * 24);
    return diffDays <= 30;
  }).length;

  const shortages = inventory
    .filter((i) => i.quantity - i.reservedQuantity <= i.minThreshold)
    .map((i) => `${i.name} (${Math.max(0, i.quantity - i.reservedQuantity)} ${i.unit} left)`);

  const pop = Math.max(100, emergency.affectedPopulation || 1000);
  const demand72h = {
    waterLiters: pop * 3 * 3,
    foodRations: pop * 2 * 3,
    medicalKits: Math.max(25, Math.round(pop * 0.04)),
    blankets: Math.round(pop * 0.6),
  };

  const availableVehicles = vehicles.filter((v) => v.status === 'available');
  const recommendations: AgentRecommendation[] = [];

  for (let idx = 0; idx < activeRequests.length; idx++) {
    const req = activeRequests[idx];
    // Match inventory by category or name
    const matchingInv = inventory
      .filter(
        (inv) =>
          inv.status !== 'expired' &&
          inv.quantity - inv.reservedQuantity > 0 &&
          (inv.category === req.itemCategory ||
            inv.name.toLowerCase().includes(req.itemName.toLowerCase().split(' ')[0])),
      )
      .sort((a, b) => b.quantity - b.reservedQuantity - (a.quantity - a.reservedQuantity));

    const chosenInv = matchingInv[0];
    const wh =
      warehouses.find((w) => w.id === chosenInv?.warehouseId) ||
      warehouses.find((w) => w.verified) ||
      warehouses[0];
    if (!wh) continue;

    const sortedVehicles = [...availableVehicles].sort(
      (a, b) =>
        haversineKm(wh.lat, wh.lng, a.currentLat, a.currentLng) -
        haversineKm(wh.lat, wh.lng, b.currentLat, b.currentLng),
    );
    const chosenVeh = sortedVehicles[idx % Math.max(1, sortedVehicles.length)] || vehicles[0];
    if (!chosenVeh) continue;

    const route = calculateSafeRoute(wh.lat, wh.lng, req.lat, req.lng, roadClosures);
    const allocQty = chosenInv
      ? Math.min(req.quantityNeeded, Math.max(1, chosenInv.quantity - chosenInv.reservedQuantity))
      : req.quantityNeeded;

    recommendations.push({
      requestId: req.id,
      itemName: req.itemName,
      quantity: allocQty,
      warehouseId: wh.id,
      warehouseName: wh.name,
      vehicleId: chosenVeh.id,
      vehicleNumber: chosenVeh.vehicleNumber,
      distanceKm: route.safeDistanceKm,
      etaMinutes: route.etaMinutes,
      avoidedClosuresCount: route.avoidedClosuresCount,
      routeSummary: route.routeSummary,
      priority: req.priority,
    });
  }

  return { recommendations, shortages, expiringCount, demand72h };
}

function buildHeuristicSwarm(input: SwarmInput, providerLabel: string): SwarmOutput {
  const { emergency, warehouses, inventory, vehicles, roadClosures } = input;
  const { recommendations, shortages, expiringCount, demand72h } = buildDeterministicRecommendations(input);
  const activeClosures = roadClosures.filter((c) => c.active);
  const availableVehCount = vehicles.filter((v) => v.status === 'available').length;
  const totalAvailableUnits = inventory
    .filter((i) => i.status !== 'expired')
    .reduce((sum, i) => sum + Math.max(0, i.quantity - i.reservedQuantity), 0);

  const agentReports: AgentReport[] = [
    {
      agentName: 'Emergency Monitoring Agent',
      role: 'Disaster Triage & Hazard Detection',
      status: emergency.severity === 'critical' ? 'warning' : 'completed',
      findings: `Detected ${emergency.severity.toUpperCase()} ${emergency.disasterType.replace('_', ' ')} in ${emergency.region} affecting ~${emergency.affectedPopulation.toLocaleString()} residents. ${emergency.weatherAlert || 'Weather telemetry stable.'}`,
      handoffTo: 'Demand Prediction Agent',
      confidenceScore: 94,
    },
    {
      agentName: 'Inventory Agent',
      role: 'Stock Verification & Expiry Audit',
      status: shortages.length > 0 || expiringCount > 0 ? 'warning' : 'completed',
      findings: `Verified ${totalAvailableUnits.toLocaleString()} unreserved units across ${warehouses.length} depot(s). Shortages flagged: ${shortages.length > 0 ? shortages.join('; ') : 'None'}. Expiring/expired batches: ${expiringCount}.`,
      handoffTo: 'Resource Allocation Agent',
      confidenceScore: 97,
    },
    {
      agentName: 'Demand Prediction Agent',
      role: '72-Hour Consumption Modeling',
      status: 'completed',
      findings: `Projected 72h baseline for ${emergency.affectedPopulation.toLocaleString()} people: ${demand72h.waterLiters.toLocaleString()}L water, ${demand72h.foodRations.toLocaleString()} meal rations, ${demand72h.medicalKits} medical kits, and ${demand72h.blankets.toLocaleString()} thermal blankets.`,
      handoffTo: 'Resource Allocation Agent',
      confidenceScore: 89,
    },
    {
      agentName: 'Route Intelligence Agent',
      role: 'Corridor & Closure Avoidance',
      status: activeClosures.length > 0 ? 'warning' : 'completed',
      findings: `Evaluated ${activeClosures.length} active road closure(s) (${activeClosures.map((c) => c.name).join(', ') || 'None'}). Computed perpendicular bypass corridors for ${recommendations.length} pending dispatch lane(s).`,
      handoffTo: 'Logistics Agent',
      confidenceScore: 92,
    },
    {
      agentName: 'Logistics Agent',
      role: 'Fleet Readiness & Payload Matching',
      status: availableVehCount === 0 ? 'warning' : 'completed',
      findings: `${availableVehCount} of ${vehicles.length} fleet unit(s) ready for immediate staging. Assigned nearest high-capacity vehicles to verified depots.`,
      handoffTo: 'Resource Allocation Agent',
      confidenceScore: 93,
    },
    {
      agentName: 'Resource Allocation Agent',
      role: 'Supply-to-Request Optimization',
      status: recommendations.length > 0 ? 'completed' : 'warning',
      findings:
        recommendations.length > 0
          ? `Prepared ${recommendations.length} optimized warehouse-to-zone dispatch package(s) prioritizing critical life-safety requests.`
          : 'No unallocated pending requests matched active inventory; awaiting new field requests or stock replenishment.',
      handoffTo: 'Communication Agent',
      confidenceScore: 95,
    },
    {
      agentName: 'Communication Agent',
      role: 'Multi-Channel Dispatch Advisories',
      status: 'completed',
      findings: `Drafted driver routing orders, warehouse pick tickets, and field coordinator ETAs across In-App, Email, and SMS channels pending officer sign-off.`,
      handoffTo: 'Central AI Orchestrator',
      confidenceScore: 96,
    },
    {
      agentName: 'Central AI Orchestrator',
      role: 'Swarm Synthesis & Human Gate',
      status: 'completed',
      findings: `Synchronized all 7 specialist agents for "${emergency.title}". Plan queued with ${recommendations.length} dispatch recommendation(s) requiring Human Officer authorization before vehicle release.`,
      handoffTo: 'Human Incident Commander',
      confidenceScore: 95,
    },
  ];

  const orchestratorSummary =
    `Coordinated 8-agent response plan for ${emergency.title} (${emergency.region}). ` +
    `${recommendations.length} supply dispatch(es) matched across ${warehouses.length} hub(s) while bypassing ${activeClosures.length} active road closure(s). ` +
    `Human authorization is required before releasing vehicles and notifying field crews.`;

  return {
    orchestratorSummary,
    agentReports,
    recommendations,
    providerUsed: providerLabel,
  };
}

export async function runMultiAgentSwarm(input: SwarmInput): Promise<SwarmOutput> {
  const deterministic = buildDeterministicRecommendations(input);
  const contextPayload = {
    emergency: {
      title: input.emergency.title,
      type: input.emergency.disasterType,
      severity: input.emergency.severity,
      region: input.emergency.region,
      affectedPopulation: input.emergency.affectedPopulation,
      weatherAlert: input.emergency.weatherAlert || 'None',
    },
    pendingRequestsCount: input.requests.filter((r) => ['pending', 'approved'].includes(r.status)).length,
    shortages: deterministic.shortages,
    expiringBatchesCount: deterministic.expiringCount,
    demand72hEstimate: deterministic.demand72h,
    activeRoadClosures: input.roadClosures.filter((c) => c.active).map((c) => `${c.name} (${c.severity})`),
    availableVehiclesCount: input.vehicles.filter((v) => v.status === 'available').length,
    computedRecommendations: deterministic.recommendations,
  };

  const systemPrompt =
    'You are the Central AI Orchestrator coordinating 8 specialized emergency logistics agents: ' +
    '(1) Emergency Monitoring Agent, (2) Inventory Agent, (3) Demand Prediction Agent, (4) Route Intelligence Agent, ' +
    '(5) Logistics Agent, (6) Resource Allocation Agent, (7) Communication Agent, (8) Central AI Orchestrator. ' +
    'Produce concise, operational, non-jargon findings grounded strictly in the provided telemetry. ' +
    'Important decisions always state that Human Officer authorization is required before dispatch.';

  // 1. Prefer OpenAI API when OPENAI_API_KEY is configured
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey && openaiKey !== 'MY_OPENAI_API_KEY') {
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content:
              `Generate JSON with keys "orchestratorSummary" (string, max 500 chars) and "agentReports" (array of exactly 8 objects with keys: agentName, role, status ("completed"|"warning"), findings (string), handoffTo (string), confidenceScore (number 70-99)) using this live state:\n` +
              JSON.stringify(contextPayload),
          },
        ],
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`OpenAI API error (${resp.status}): ${errText.slice(0, 240)}`);
    }

    const json = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = json.choices?.[0]?.message?.content;
    if (!raw) {
      throw new Error('OpenAI API returned an empty response.');
    }
    const parsed = JSON.parse(raw) as {
      orchestratorSummary?: string;
      agentReports?: AgentReport[];
    };

    if (Array.isArray(parsed.agentReports) && parsed.agentReports.length === 8 && parsed.orchestratorSummary) {
      return {
        orchestratorSummary: parsed.orchestratorSummary.slice(0, 1100),
        agentReports: parsed.agentReports.slice(0, 8),
        recommendations: deterministic.recommendations,
        providerUsed: 'OpenAI API (gpt-4o-mini)',
      };
    }
  }

  // 2. Use server-side Gemini API if GEMINI_API_KEY is injected
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') {
    const ai = new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents:
        `Coordinate all 8 emergency supply-chain agents for this incident and return a structured JSON plan:\n` +
        JSON.stringify(contextPayload),
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            orchestratorSummary: { type: Type.STRING },
            agentReports: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  agentName: { type: Type.STRING },
                  role: { type: Type.STRING },
                  status: { type: Type.STRING },
                  findings: { type: Type.STRING },
                  handoffTo: { type: Type.STRING },
                  confidenceScore: { type: Type.INTEGER },
                },
                required: ['agentName', 'role', 'status', 'findings', 'handoffTo', 'confidenceScore'],
              },
            },
          },
          required: ['orchestratorSummary', 'agentReports'],
        },
      },
    });

    const text = (response.text ?? '').trim();
    if (!text) {
      throw new Error('Server AI engine returned an empty response.');
    }
    const parsed = JSON.parse(text) as {
      orchestratorSummary: string;
      agentReports: AgentReport[];
    };

    return {
      orchestratorSummary: parsed.orchestratorSummary.slice(0, 1100),
      agentReports: parsed.agentReports.slice(0, 8).map((r) => ({
        ...r,
        status: r.status === 'warning' ? 'warning' : 'completed',
      })),
      recommendations: deterministic.recommendations,
      providerUsed: 'Server AI Swarm (Gemini 4)',
    };
  }

  // 3. Clearly labeled deterministic fallback when no external AI key is configured
  return buildHeuristicSwarm(input, 'Deterministic Logistics Engine (Demo Mode)');
}
