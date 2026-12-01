import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLandEvidenceId,
  computeGeodesicPolygonAreaSqMeters,
  computeHaversineDistanceMeters,
  computePolygonCentroid,
  computePolygonPerimeterMeters,
  computeSegmentLengthsMeters,
  convertSqMetersToUnits,
} from './landMapLogic';
import type { LandParcelPoint } from '../types/agri';

test('computeGeodesicPolygonAreaSqMeters returns 0 for fewer than 3 points', () => {
  assert.equal(computeGeodesicPolygonAreaSqMeters([]), 0);
  assert.equal(computeGeodesicPolygonAreaSqMeters([{ lat: 29.68, lng: 76.99 }]), 0);
  assert.equal(
    computeGeodesicPolygonAreaSqMeters([
      { lat: 29.68, lng: 76.99 },
      { lat: 29.681, lng: 76.991 },
    ]),
    0,
  );
});

test('geodesic area, perimeter, segment lengths, and unit conversion match expected farm plot geometry', () => {
  // ~100m x 100m parcel near Karnal (1 hectare ~ 2.471 acres)
  const plot: LandParcelPoint[] = [
    { lat: 29.6857, lng: 76.9905 },
    { lat: 29.6857, lng: 76.991534 },
    { lat: 29.6866, lng: 76.991534 },
    { lat: 29.6866, lng: 76.9905 },
  ];

  const sqMeters = computeGeodesicPolygonAreaSqMeters(plot);
  const perimeter = computePolygonPerimeterMeters(plot);
  const segments = computeSegmentLengthsMeters(plot);
  const units = convertSqMetersToUnits(sqMeters);
  const centroid = computePolygonCentroid(plot);

  assert.ok(sqMeters > 9500 && sqMeters < 10500, `Expected ~10000 sq m, got ${sqMeters}`);
  assert.ok(perimeter > 390 && perimeter < 410, `Expected ~400m perimeter, got ${perimeter}`);
  assert.equal(segments.length, 4);
  assert.ok(units.areaHectares > 0.95 && units.areaHectares < 1.05);
  assert.ok(units.areaAcres > 2.35 && units.areaAcres < 2.6);
  assert.ok(units.areaBigha > 3.7 && units.areaBigha < 4.2);
  assert.ok(Math.abs(centroid.lat - 29.68615) < 0.0001);
  assert.ok(Math.abs(centroid.lng - 76.991017) < 0.0001);
});

test('computeHaversineDistanceMeters accurately measures 1 degree latitude (~111.19 km)', () => {
  const dist = computeHaversineDistanceMeters({ lat: 28, lng: 77 }, { lat: 29, lng: 77 });
  assert.ok(dist > 111000 && dist < 111400, `Expected ~111.19km, got ${dist}`);
});

test('buildLandEvidenceId creates deterministic structured evidence codes', () => {
  const id = buildLandEvidenceId('North Canal Plot', '2026-11-28T10:00:00Z');
  assert.ok(id.startsWith('AGO-NORTHC-20261128-'));
});
