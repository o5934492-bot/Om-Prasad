import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMoistureDropletPath,
  buildSoilHeatmapCells,
  buildSoilTrendSeries,
  buildSplitHexagonPaths,
  classifySoilMoisture,
  classifySoilPh,
  computeSoilHealthIndex,
  computeTrendSummary,
} from './soilHeatmapLogic';
import type { IrrigationLog, SoilRecord } from '../types/agri';

test('classifySoilPh distinguishes acidic, optimal neutral, and alkaline zones', () => {
  assert.equal(classifySoilPh(5.4).band, 'Acidic');
  assert.equal(classifySoilPh(6.8).band, 'Optimal');
  assert.equal(classifySoilPh(7.4).band, 'Optimal');
  assert.equal(classifySoilPh(8.3).band, 'Alkaline');
});

test('classifySoilMoisture identifies dry stress, optimal capacity, saturated, and unrecorded', () => {
  assert.equal(classifySoilMoisture(null).band, 'Unrecorded');
  assert.equal(classifySoilMoisture(24).band, 'Dry Stress');
  assert.equal(classifySoilMoisture(56).band, 'Optimal');
  assert.equal(classifySoilMoisture(84).band, 'Saturated');
});

test('computeSoilHealthIndex rewards balanced pH and field capacity moisture', () => {
  const optimalScore = computeSoilHealthIndex(6.8, 55);
  const stressedScore = computeSoilHealthIndex(8.7, 18);
  assert.ok(optimalScore >= 92, `Expected >=92, got ${optimalScore}`);
  assert.ok(stressedScore < 45, `Expected <45, got ${stressedScore}`);
});

test('buildSoilHeatmapCells prioritizes direct soil moisture and falls back to matching irrigation log', () => {
  const soilRecords: SoilRecord[] = [
    {
      id: 's1',
      userId: 'u1',
      fieldName: 'North Canal Plot',
      date: '2026-11-10',
      ph: 7.1,
      nitrogen: 210,
      phosphorus: 22,
      potassium: 195,
      organicCarbon: 0.56,
      moisturePercent: 61,
      texture: 'Loamy',
      source: 'laboratory',
    },
    {
      id: 's2',
      userId: 'u1',
      fieldName: 'East Ridge Plot',
      date: '2026-11-12',
      ph: 5.7,
      nitrogen: 185,
      phosphorus: 18,
      potassium: 165,
      organicCarbon: 0.44,
      texture: 'Sandy Loam',
      source: 'manual',
    },
    {
      id: 's3',
      userId: 'u1',
      fieldName: 'Unlogged Strip',
      date: '2026-11-01',
      ph: 8.1,
      nitrogen: 160,
      phosphorus: 15,
      potassium: 220,
      organicCarbon: 0.39,
      texture: 'Clay Loam',
      source: 'laboratory',
    },
  ];

  const irrigationLogs: IrrigationLog[] = [
    {
      id: 'irr-1',
      userId: 'u1',
      fieldName: 'East Ridge Plot',
      crop: 'Mustard',
      date: '2026-11-19',
      method: 'Drip',
      durationHours: 2,
      waterLitres: 14500,
      moisturePercent: 48,
      dataSource: 'manual',
    },
  ];

  const cells = buildSoilHeatmapCells(soilRecords, irrigationLogs);
  assert.equal(cells.length, 3);
  // Sorted newest date first: s2 (2026-11-12), s1 (2026-11-10), s3 (2026-11-01)
  assert.equal(cells[0].id, 's2');
  assert.equal(cells[0].moisturePercent, 48);
  assert.equal(cells[0].moistureOrigin, 'irrigation-log');
  assert.equal(cells[0].phStatus.band, 'Acidic');

  assert.equal(cells[1].id, 's1');
  assert.equal(cells[1].moisturePercent, 61);
  assert.equal(cells[1].moistureOrigin, 'soil-record');
  assert.equal(cells[1].phStatus.band, 'Optimal');

  assert.equal(cells[2].id, 's3');
  assert.equal(cells[2].moisturePercent, null);
  assert.equal(cells[2].moistureOrigin, 'unrecorded');
  assert.equal(cells[2].moistureStatus.band, 'Unrecorded');
});

test('buildSplitHexagonPaths and buildMoistureDropletPath produce valid closed SVG paths', () => {
  const hex = buildSplitHexagonPaths(100, 100, 40);
  assert.equal(hex.vertices.length, 6);
  assert.ok(hex.fullHexPath.startsWith('M100,60'));
  assert.ok(hex.phHalfPath.endsWith('Z'));
  assert.ok(hex.moistureHalfPath.endsWith('Z'));

  const drop = buildMoistureDropletPath(10);
  assert.ok(drop.startsWith('M 0 -12.50'));
  assert.ok(drop.endsWith('Z'));
});

test('buildSoilTrendSeries sorts chronologically ascending, filters by field, and computes deltas', () => {
  const soilRecords: SoilRecord[] = [
    {
      id: 't3',
      userId: 'u1',
      fieldName: 'North Canal Plot',
      date: '2026-11-20',
      ph: 6.9,
      nitrogen: 215,
      phosphorus: 24,
      potassium: 195,
      organicCarbon: 0.58,
      moisturePercent: 60,
      texture: 'Loamy',
      source: 'laboratory',
    },
    {
      id: 't1',
      userId: 'u1',
      fieldName: 'North Canal Plot',
      date: '2026-09-10',
      ph: 6.2,
      nitrogen: 190,
      phosphorus: 19,
      potassium: 175,
      organicCarbon: 0.45,
      moisturePercent: 42,
      texture: 'Loamy',
      source: 'laboratory',
    },
    {
      id: 't2',
      userId: 'u1',
      fieldName: 'East Ridge Plot',
      date: '2026-10-15',
      ph: 7.7,
      nitrogen: 180,
      phosphorus: 18,
      potassium: 185,
      organicCarbon: 0.49,
      moisturePercent: 34,
      texture: 'Sandy Loam',
      source: 'manual',
    },
  ];

  const allSeries = buildSoilTrendSeries(soilRecords, [], 'ALL');
  assert.equal(allSeries.length, 3);
  assert.deepEqual(
    allSeries.map((p) => p.id),
    ['t1', 't2', 't3'],
  );

  const northSeries = buildSoilTrendSeries(soilRecords, [], 'North Canal Plot');
  assert.equal(northSeries.length, 2);
  assert.deepEqual(
    northSeries.map((p) => p.id),
    ['t1', 't3'],
  );

  const summary = computeTrendSummary(northSeries);
  assert.equal(summary.count, 2);
  assert.equal(summary.phDelta, 0.7);
  assert.equal(summary.phDirection, 'Rising');
  assert.equal(summary.moistureDelta, 18);
  assert.equal(summary.moistureDirection, 'Rising');
  assert.equal(summary.minPh, 6.2);
  assert.equal(summary.maxPh, 6.9);
});

