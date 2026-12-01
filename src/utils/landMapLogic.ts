import type { LandParcelPoint } from '../types/agri';

const EARTH_RADIUS_METERS = 6371008.8;
const SQ_METERS_PER_ACRE = 4046.8564224;
const SQ_METERS_PER_HECTARE = 10000;
// Standard North Indian Pucca Bigha (~0.625 acre = 2529.285 sq m)
const SQ_METERS_PER_BIGHA = 2529.285264;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in meters between two WGS84 coordinates (Haversine).
 */
export function computeHaversineDistanceMeters(a: LandParcelPoint, b: LandParcelPoint): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(Math.max(0, h))));
}

/**
 * Computes spherical geodesic polygon area in square meters using the excess formula
 * (consistent with google.maps.geometry.spherical.computeArea).
 */
export function computeGeodesicPolygonAreaSqMeters(points: LandParcelPoint[]): number {
  if (!Array.isArray(points) || points.length < 3) return 0;

  let total = 0;
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const lat1 = toRadians(p1.lat);
    const lat2 = toRadians(p2.lat);
    const dLng = toRadians(p2.lng - p1.lng);
    total += dLng * (2 + Math.sin(lat1) + Math.sin(lat2));
  }

  return Math.abs((total * EARTH_RADIUS_METERS * EARTH_RADIUS_METERS) / 2);
}

/**
 * Computes total closed perimeter length in meters along all polygon edges.
 */
export function computePolygonPerimeterMeters(points: LandParcelPoint[]): number {
  if (!Array.isArray(points) || points.length < 2) return 0;
  let total = 0;
  const n = points.length;
  const edgeCount = n >= 3 ? n : n - 1;
  for (let i = 0; i < edgeCount; i++) {
    total += computeHaversineDistanceMeters(points[i], points[(i + 1) % n]);
  }
  return total;
}

/**
 * Returns individual edge segment lengths (in meters) around a closed polygon.
 */
export function computeSegmentLengthsMeters(points: LandParcelPoint[]): number[] {
  if (!Array.isArray(points) || points.length < 2) return [];
  const n = points.length;
  const edgeCount = n >= 3 ? n : n - 1;
  const lengths: number[] = [];
  for (let i = 0; i < edgeCount; i++) {
    lengths.push(computeHaversineDistanceMeters(points[i], points[(i + 1) % n]));
  }
  return lengths;
}

export function convertSqMetersToUnits(areaSqMeters: number): {
  areaSqMeters: number;
  areaAcres: number;
  areaHectares: number;
  areaBigha: number;
} {
  const safeSq = Math.max(0, Number.isFinite(areaSqMeters) ? areaSqMeters : 0);
  return {
    areaSqMeters: Number(safeSq.toFixed(1)),
    areaAcres: Number((safeSq / SQ_METERS_PER_ACRE).toFixed(3)),
    areaHectares: Number((safeSq / SQ_METERS_PER_HECTARE).toFixed(3)),
    areaBigha: Number((safeSq / SQ_METERS_PER_BIGHA).toFixed(2)),
  };
}

export function computePolygonCentroid(points: LandParcelPoint[]): LandParcelPoint {
  if (!Array.isArray(points) || points.length === 0) {
    return { lat: 29.6857, lng: 76.9905 };
  }
  const sum = points.reduce(
    (acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }),
    { lat: 0, lng: 0 },
  );
  return {
    lat: Number((sum.lat / points.length).toFixed(6)),
    lng: Number((sum.lng / points.length).toFixed(6)),
  };
}

export function buildLandEvidenceId(parcelName: string, timestampIso?: string): string {
  const slug = (parcelName || 'FIELD')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 6)
    .padEnd(4, 'X');
  const datePart = (timestampIso || new Date().toISOString()).slice(0, 10).replace(/-/g, '');
  const hashNum = Math.abs(
    Array.from(`${parcelName}:${timestampIso || ''}`).reduce(
      (h, ch) => (h * 31 + ch.charCodeAt(0)) | 0,
      17,
    ),
  )
    .toString(36)
    .toUpperCase()
    .slice(0, 4)
    .padStart(4, '0');
  return `AGO-${slug}-${datePart}-${hashNum}`;
}
