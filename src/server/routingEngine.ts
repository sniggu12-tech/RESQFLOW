import type { RoadClosure, RouteCalculationResult } from '../types/resqflow.ts';

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

function pointToSegmentDistanceKm(
  pLat: number,
  pLng: number,
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const avgLatRad = toRad((aLat + bLat) / 2);
  const kx = 111.32 * Math.cos(avgLatRad);
  const ky = 110.57;

  const ax = aLng * kx;
  const ay = aLat * ky;
  const bx = bLng * kx;
  const by = bLat * ky;
  const px = pLng * kx;
  const py = pLat * ky;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(px - ax, py - ay);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(px - projX, py - projY);
}

export function calculateSafeRoute(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  closures: Pick<RoadClosure, 'name' | 'lat' | 'lng' | 'radiusKm' | 'active' | 'severity'>[],
): RouteCalculationResult {
  const directDistanceKm = Math.max(0.5, haversineKm(originLat, originLng, destLat, destLng));
  const activeClosures = closures.filter((c) => c.active);

  const intersecting = activeClosures.filter((c) => {
    const dist = pointToSegmentDistanceKm(c.lat, c.lng, originLat, originLng, destLat, destLng);
    return dist <= c.radiusKm;
  });

  if (intersecting.length === 0) {
    const midLat = Number(((originLat + destLat) / 2).toFixed(5));
    const midLng = Number(((originLng + destLng) / 2).toFixed(5));
    const roadFactor = 1.18;
    const safeDistanceKm = Number((directDistanceKm * roadFactor).toFixed(2));
    const etaMinutes = Math.max(8, Math.round((safeDistanceKm / 42) * 60));
    return {
      directDistanceKm,
      safeDistanceKm,
      etaMinutes,
      avoidedClosures: [],
      avoidedClosuresCount: 0,
      waypoints: [
        [originLat, originLng],
        [midLat, midLng],
        [destLat, destLng],
      ],
      routeSummary: `Primary arterial corridor (${safeDistanceKm} km, ${etaMinutes} min ETA, no closures).`,
    };
  }

  // Compute perpendicular bypass waypoints outside every intersecting closure radius
  const waypoints: [number, number][] = [[originLat, originLng]];
  const dLat = destLat - originLat;
  const dLng = destLng - originLng;
  const norm = Math.hypot(dLat, dLng) || 0.01;
  const perpLat = -dLng / norm;
  const perpLng = dLat / norm;

  for (const c of intersecting) {
    const detourDeg = ((c.radiusKm + 1.4) / 111.0);
    const candA: [number, number] = [
      Number((c.lat + perpLat * detourDeg).toFixed(5)),
      Number((c.lng + perpLng * detourDeg).toFixed(5)),
    ];
    const candB: [number, number] = [
      Number((c.lat - perpLat * detourDeg).toFixed(5)),
      Number((c.lng - perpLng * detourDeg).toFixed(5)),
    ];
    const distA = haversineKm(originLat, originLng, candA[0], candA[1]) + haversineKm(candA[0], candA[1], destLat, destLng);
    const distB = haversineKm(originLat, originLng, candB[0], candB[1]) + haversineKm(candB[0], candB[1], destLat, destLng);
    waypoints.push(distA <= distB ? candA : candB);
  }
  waypoints.push([destLat, destLng]);

  let totalKm = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    totalKm += haversineKm(waypoints[i][0], waypoints[i][1], waypoints[i + 1][0], waypoints[i + 1][1]);
  }
  const safeDistanceKm = Number((totalKm * 1.15).toFixed(2));
  const etaMinutes = Math.max(12, Math.round((safeDistanceKm / 36) * 60));
  const avoidedNames = intersecting.map((c) => c.name);

  return {
    directDistanceKm,
    safeDistanceKm,
    etaMinutes,
    avoidedClosures: avoidedNames,
    avoidedClosuresCount: avoidedNames.length,
    waypoints,
    routeSummary: `Safe bypass corridor avoiding ${avoidedNames.join(', ')} (${safeDistanceKm} km, ${etaMinutes} min ETA).`,
  };
}
