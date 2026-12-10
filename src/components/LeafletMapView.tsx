import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type {
  Delivery,
  Emergency,
  RoadClosure,
  Vehicle,
  Warehouse,
} from '../types/resqflow.ts';

interface LeafletMapViewProps {
  emergencies: Emergency[];
  warehouses: Warehouse[];
  vehicles: Vehicle[];
  roadClosures: RoadClosure[];
  deliveries: Delivery[];
  plannedWaypoints?: [number, number][];
  heightClass?: string;
}

function createPinIcon(color: string, label: string) {
  return L.divIcon({
    className: 'custom-resq-pin',
    html: `<div style="display:flex;align-items:center;gap:4px;background:${color};color:#fff;padding:3px 7px;border-radius:6px;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.35);border:1.5px solid #ffffff;">${label}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

export function LeafletMapView({
  emergencies,
  warehouses,
  vehicles,
  roadClosures,
  deliveries,
  plannedWaypoints,
  heightClass = 'h-[440px]',
}: LeafletMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [19.1, 72.89],
      zoom: 11,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds: L.LatLngExpression[] = [];

    function buildPopupNode(titleText: string, line1: string, line2?: string): HTMLElement {
      const wrap = document.createElement('div');
      wrap.style.minWidth = '180px';
      wrap.style.fontFamily = 'sans-serif';
      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '700';
      titleEl.style.fontSize = '13px';
      titleEl.style.color = '#0B1D3A';
      titleEl.textContent = titleText;
      const line1El = document.createElement('div');
      line1El.style.fontSize = '11px';
      line1El.style.color = '#475569';
      line1El.style.marginTop = '3px';
      line1El.textContent = line1;
      wrap.appendChild(titleEl);
      wrap.appendChild(line1El);
      if (line2) {
        const line2El = document.createElement('div');
        line2El.style.fontSize = '11px';
        line2El.style.marginTop = '4px';
        line2El.textContent = line2;
        wrap.appendChild(line2El);
      }
      return wrap;
    }

    // Emergencies (Red markers)
    for (const em of emergencies) {
      if (typeof em.lat !== 'number' || typeof em.lng !== 'number') continue;
      bounds.push([em.lat, em.lng]);
      const color = em.status === 'resolved' ? '#475569' : '#DC2626';
      const marker = L.marker([em.lat, em.lng], {
        icon: createPinIcon(color, `ALERT · ${em.disasterType.toUpperCase()}`),
      });
      marker.bindPopup(
        buildPopupNode(
          em.title,
          `${em.region} · ${em.severity.toUpperCase()}`,
          `Affected: ${em.affectedPopulation.toLocaleString()}`,
        ),
      );
      marker.addTo(group);
    }

    // Warehouses (Navy markers)
    for (const wh of warehouses) {
      if (typeof wh.lat !== 'number' || typeof wh.lng !== 'number') continue;
      bounds.push([wh.lat, wh.lng]);
      const marker = L.marker([wh.lat, wh.lng], {
        icon: createPinIcon('#0B1D3A', `HUB · ${wh.name.slice(0, 14)}`),
      });
      marker.bindPopup(
        buildPopupNode(
          wh.name,
          wh.verified ? 'Verified Supplier Depot' : 'Pending Verification',
          wh.address,
        ),
      );
      marker.addTo(group);
    }

    // Vehicles (Slate-Blue markers)
    for (const veh of vehicles) {
      if (typeof veh.currentLat !== 'number' || typeof veh.currentLng !== 'number') continue;
      bounds.push([veh.currentLat, veh.currentLng]);
      const color = veh.status === 'dispatched' ? '#0284C7' : '#1E293B';
      const marker = L.marker([veh.currentLat, veh.currentLng], {
        icon: createPinIcon(color, `${veh.vehicleNumber}`),
      });
      marker.bindPopup(
        buildPopupNode(
          veh.vehicleNumber,
          `Driver: ${veh.driverName} · ${veh.status}`,
          `Payload: ${veh.capacityKg.toLocaleString()} kg`,
        ),
      );
      marker.addTo(group);
    }

    // Road Closures (Amber/Red Hazard Circles)
    for (const rc of roadClosures) {
      if (!rc.active || typeof rc.lat !== 'number' || typeof rc.lng !== 'number') continue;
      bounds.push([rc.lat, rc.lng]);
      const circle = L.circle([rc.lat, rc.lng], {
        radius: rc.radiusKm * 1000,
        color: '#D97706',
        fillColor: '#DC2626',
        fillOpacity: 0.22,
        weight: 2,
      });
      circle.bindPopup(
        buildPopupNode(
          `Closure: ${rc.name}`,
          `${rc.severity.toUpperCase()} · ${rc.radiusKm} km radius`,
          rc.reason,
        ),
      );
      circle.addTo(group);
    }

    // Active Deliveries (Polylines)
    for (const del of deliveries) {
      if (['cancelled', 'delivered'].includes(del.status)) continue;
      const line = L.polyline(
        [
          [del.originLat, del.originLng],
          [del.destLat, del.destLng],
        ],
        {
          color: del.status === 'pending_approval' ? '#D97706' : '#0284C7',
          weight: 3,
          dashArray: del.status === 'pending_approval' ? '6 6' : undefined,
        },
      );
      line.bindPopup(
        buildPopupNode(
          `${del.itemName} (${del.quantity})`,
          `${del.status.replace('_', ' ')} · ${del.distanceKm} km · ${del.etaMinutes} min`,
        ),
      );
      line.addTo(group);
    }

    // Planned safe detour route
    if (plannedWaypoints && plannedWaypoints.length >= 2) {
      const safeLine = L.polyline(plannedWaypoints, {
        color: '#16A34A',
        weight: 4,
      });
      safeLine.addTo(group);
      for (const wp of plannedWaypoints) {
        bounds.push(wp);
      }
    }

    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 13 });
    }
  }, [emergencies, warehouses, vehicles, roadClosures, deliveries, plannedWaypoints]);

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-300">
        <span>Red Pin: Active Emergency</span>
        <span aria-hidden="true">·</span>
        <span>Navy Pin: Warehouse Depot</span>
        <span aria-hidden="true">·</span>
        <span>Slate Pin: Fleet Vehicle</span>
        <span aria-hidden="true">·</span>
        <span>Shaded Zone: Road Closure</span>
        <span aria-hidden="true">·</span>
        <span>Green Line: Safe Detour Corridor</span>
      </div>
    </div>
  );
}
