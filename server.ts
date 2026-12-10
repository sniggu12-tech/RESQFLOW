import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/server/firebaseAdmin.ts';
import { calculateSafeRoute } from './src/server/routingEngine.ts';
import { runMultiAgentSwarm, type SwarmInput } from './src/server/agentsSwarm.ts';
import { dispatchExternalNotification } from './src/server/notifications.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  // Public health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiProviders: {
        openaiConfigured: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'MY_OPENAI_API_KEY'),
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      },
    });
  });

  // Live weather & disaster feed endpoint (Open-Meteo public weather telemetry for coordinates, with clear fallback)
  app.get('/api/weather/alerts', requireAuth, async (req: AuthRequest, res) => {
    const lat = Number(req.query.lat ?? 19.076);
    const lng = Number(req.query.lng ?? 72.8777);
    if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Invalid latitude or longitude coordinates.' });
      return;
    }

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&current=temperature_2m,precipitation,wind_speed_10m,weather_code`;
      const resp = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!resp.ok) {
        throw new Error(`Open-Meteo HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as {
        current?: {
          temperature_2m?: number;
          precipitation?: number;
          wind_speed_10m?: number;
          weather_code?: number;
        };
      };
      const cur = data.current ?? {};
      const wind = cur.wind_speed_10m ?? 0;
      const rain = cur.precipitation ?? 0;
      const advisory =
        rain >= 15 || wind >= 55
          ? `Severe Weather Alert: ${rain}mm/h precipitation, ${wind} km/h winds.`
          : `Live Telemetry: ${cur.temperature_2m ?? '--'}°C, ${rain}mm/h rain, ${wind} km/h winds.`;

      res.json({
        source: 'Open-Meteo Live Weather Telemetry',
        advisory,
        metrics: cur,
      });
    } catch {
      res.json({
        source: 'Demo Regional Weather Feed (Offline Fallback)',
        advisory: 'Demo Advisory: Heavy monsoon band monitoring active across coastal sector.',
        metrics: { temperature_2m: 28.4, precipitation: 12.2, wind_speed_10m: 38.0 },
      });
    }
  });

  // Route Intelligence & Closure Avoidance Calculation
  app.post('/api/routes/calculate', requireAuth, (req: AuthRequest, res) => {
    const { originLat, originLng, destLat, destLng, closures } = req.body ?? {};
    if (
      typeof originLat !== 'number' ||
      typeof originLng !== 'number' ||
      typeof destLat !== 'number' ||
      typeof destLng !== 'number'
    ) {
      res.status(400).json({ error: 'Valid numeric origin and destination coordinates are required.' });
      return;
    }

    const safeClosures = Array.isArray(closures) ? closures.slice(0, 50) : [];
    const result = calculateSafeRoute(originLat, originLng, destLat, destLng, safeClosures);
    res.json(result);
  });

  // 8-Agent Autonomous Swarm Orchestration
  app.post('/api/agents/orchestrate', requireAuth, async (req: AuthRequest, res) => {
    try {
      const payload = req.body as SwarmInput;
      if (!payload || !payload.emergency || !payload.emergency.id) {
        res.status(400).json({ error: 'An active emergency object is required to run the AI swarm.' });
        return;
      }

      const result = await runMultiAgentSwarm({
        emergency: payload.emergency,
        requests: Array.isArray(payload.requests) ? payload.requests.slice(0, 40) : [],
        warehouses: Array.isArray(payload.warehouses) ? payload.warehouses.slice(0, 30) : [],
        inventory: Array.isArray(payload.inventory) ? payload.inventory.slice(0, 60) : [],
        vehicles: Array.isArray(payload.vehicles) ? payload.vehicles.slice(0, 30) : [],
        roadClosures: Array.isArray(payload.roadClosures) ? payload.roadClosures.slice(0, 30) : [],
      });

      res.json(result);
    } catch (error) {
      console.error('Multi-agent orchestration failed:', error);
      const message = error instanceof Error ? error.message : 'Multi-agent orchestration failed.';
      res.status(502).json({ error: message });
    }
  });

  // Multi-channel notification relay
  app.post('/api/notifications/dispatch', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { channel, recipientEmail, recipientPhone, title, message } = req.body ?? {};
      if (!['in_app', 'email', 'sms'].includes(channel) || typeof title !== 'string' || typeof message !== 'string') {
        res.status(400).json({ error: 'Invalid notification payload.' });
        return;
      }
      const receipt = await dispatchExternalNotification({
        channel,
        recipientEmail: typeof recipientEmail === 'string' ? recipientEmail : undefined,
        recipientPhone: typeof recipientPhone === 'string' ? recipientPhone : undefined,
        title: title.slice(0, 140),
        message: message.slice(0, 600),
      });
      res.json(receipt);
    } catch (error) {
      console.error('Notification relay failed:', error);
      const message = error instanceof Error ? error.message : 'Notification dispatch failed.';
      res.status(502).json({ error: message });
    }
  });

  // Vite dev middleware or production static files
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`RESQFLOW AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
