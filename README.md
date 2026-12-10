# RESQFLOW AI — Autonomous Emergency Response & Supply Chain Logistics Swarm

RESQFLOW AI coordinates essential relief supply distribution during floods, cyclones, earthquakes, and major infrastructure disruptions.

## Core Capabilities
- **Role-Based Access & Profiles**: Supports Admin, Emergency Officer, Supplier, Fleet Driver, NGO Coordinator, and Volunteer accounts with isolated PII contact storage.
- **Emergency Monitoring & Weather Telemetry**: Logs regional disasters, pulls live Open-Meteo weather advisories, and tracks prioritized supply requests.
- **Supplier & Inventory Management**: Tracks verified warehouses, stock thresholds, expiration dates, and supply-to-request matching.
- **Interactive Maps & Safe Route Intelligence**: Uses Leaflet and OpenStreetMap to display emergencies, depots, vehicles, and flooded/blocked road closures while computing bypass corridors and ETAs.
- **8-Agent AI Swarm**: Coordinates Emergency Monitoring, Inventory, Demand Prediction, Route Intelligence, Logistics, Resource Allocation, Communication, and Central Orchestrator agents (OpenAI API / server AI / deterministic fallback) with mandatory human officer authorization.
- **Delivery Tracking, Notifications & Analytics**: Tracks dispatch approvals, vehicle telemetry, In-App/Email/SMS alerts, Recharts performance graphs, and PDF/CSV exports.

## Local Development
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and configure any optional credentials (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `SMTP_*`, `TWILIO_*`).
3. Start the full-stack Express + Vite server on port `3000`:
   ```bash
   npm run dev
   ```

## Deployment (GitHub, Vercel & Firebase/Supabase)
1. Push the repository to GitHub.
2. Connect the repository in Vercel (`vercel.json` configures the build output and API routing).
3. Add environment secrets (`OPENAI_API_KEY`, `GEMINI_API_KEY`, optional `SMTP_*` / `TWILIO_*`, and `SUPABASE_*` if connecting an external Postgres instance) in your deployment Environment Variables panel.
4. Build for production:
   ```bash
   npm run build
   ```
