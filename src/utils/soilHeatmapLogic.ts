import type { IrrigationLog, SoilRecord } from '../types/agri';

export type HeatmapMetricMode = 'combined' | 'ph' | 'moisture';

export interface PhClassification {
  band: 'Acidic' | 'Optimal' | 'Alkaline';
  label: string;
  color: string;
  guidance: string;
}

export interface MoistureClassification {
  band: 'Dry Stress' | 'Optimal' | 'Saturated' | 'Unrecorded';
  label: string;
  color: string;
  guidance: string;
}

export interface SoilHeatmapCell {
  id: string;
  fieldName: string;
  date: string;
  ph: number;
  moisturePercent: number | null;
  moistureOrigin: 'soil-record' | 'irrigation-log' | 'unrecorded';
  organicCarbon: number;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  texture: string;
  source: 'laboratory' | 'manual';
  notes?: string;
  healthScore: number;
  phStatus: PhClassification;
  moistureStatus: MoistureClassification;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function classifySoilPh(ph: number): PhClassification {
  const safePh = clampNumber(ph, 0, 14);
  if (safePh < 6.0) {
    return {
      band: 'Acidic',
      label: safePh < 5.3 ? 'Strongly Acidic' : 'Mildly Acidic',
      color: '#C86D44',
      guidance:
        'Apply agricultural lime or dolomite based on KVK Soil Health Card dosage and pair with well-rotted FYM to unlock phosphorus.',
    };
  }
  if (safePh <= 7.5) {
    return {
      band: 'Optimal',
      label: 'Optimal Neutral',
      color: '#2E7D5B',
      guidance:
        'Ideal root-zone pH for nutrient solubility (N, P, K, and Zinc). Maintain organic carbon above 0.5% with crop residue.',
    };
  }
  return {
    band: 'Alkaline',
    label: safePh > 8.2 ? 'High Alkalinity' : 'Mildly Alkaline',
    color: '#5A6E9A',
    guidance:
      'Incorporate elemental sulphur or gypsum (if sodic per lab EC/ESP) plus green manuring with dhaincha before sowing.',
  };
}

export function classifySoilMoisture(moisturePercent: number | null | undefined): MoistureClassification {
  if (moisturePercent === null || moisturePercent === undefined || !Number.isFinite(moisturePercent)) {
    return {
      band: 'Unrecorded',
      label: 'Not Recorded',
      color: '#9AA39C',
      guidance: 'Log topsoil moisture (%) in this soil test or in Irrigation Logs to track field water saturation.',
    };
  }
  const safe = clampNumber(moisturePercent, 0, 100);
  if (safe < 35) {
    return {
      band: 'Dry Stress',
      label: safe < 22 ? 'Critical Dry' : 'Moisture Deficit',
      color: '#D4A359',
      guidance: 'Root-zone moisture is below field capacity. Prioritize light irrigation and straw mulching to prevent wilting.',
    };
  }
  if (safe <= 70) {
    return {
      band: 'Optimal',
      label: 'Optimal Capacity',
      color: '#2E8B7A',
      guidance: 'Healthy field capacity balancing pore-space oxygen and root water uptake. Follow weather-adjusted schedules.',
    };
  }
  return {
    band: 'Saturated',
    label: safe > 82 ? 'Waterlogged Risk' : 'High Saturation',
    color: '#1F5B78',
    guidance: 'Excess pore moisture risks root hypoxia and collar rot. Hold irrigation and open shallow surface drainage.',
  };
}

export function computeSoilHealthIndex(ph: number, moisturePercent: number | null | undefined): number {
  // Ideal pH around 6.8 (tolerable 6.0-7.5)
  const phDiff = Math.abs(clampNumber(ph, 3.5, 10.5) - 6.8);
  const phScore = Math.max(0, 100 - phDiff * 36);

  if (moisturePercent === null || moisturePercent === undefined || !Number.isFinite(moisturePercent)) {
    return Math.round(phScore);
  }
  // Ideal moisture around 54% (optimal field capacity band 35-70%)
  const mDiff = Math.abs(clampNumber(moisturePercent, 0, 100) - 54);
  const moistureScore = Math.max(0, 100 - mDiff * 2.1);

  return Math.round(phScore * 0.55 + moistureScore * 0.45);
}

export function buildSoilHeatmapCells(
  soilRecords: SoilRecord[],
  irrigationLogs: IrrigationLog[] = [],
): SoilHeatmapCell[] {
  const latestMoistureByField = new Map<string, { moisturePercent: number; date: string }>();

  for (const log of irrigationLogs) {
    if (typeof log.moisturePercent !== 'number' || !Number.isFinite(log.moisturePercent)) continue;
    const key = (log.fieldName || '').trim().toLowerCase();
    if (!key) continue;
    const existing = latestMoistureByField.get(key);
    if (!existing || (log.date || '') > existing.date) {
      latestMoistureByField.set(key, {
        moisturePercent: clampNumber(log.moisturePercent, 0, 100),
        date: log.date || '',
      });
    }
  }

  return [...soilRecords]
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .map((rec) => {
      const hasDirectMoisture =
        typeof rec.moisturePercent === 'number' && Number.isFinite(rec.moisturePercent);
      const linked = latestMoistureByField.get((rec.fieldName || '').trim().toLowerCase());

      const moisturePercent = hasDirectMoisture
        ? clampNumber(rec.moisturePercent as number, 0, 100)
        : linked
          ? linked.moisturePercent
          : null;

      const moistureOrigin: SoilHeatmapCell['moistureOrigin'] = hasDirectMoisture
        ? 'soil-record'
        : linked
          ? 'irrigation-log'
          : 'unrecorded';

      const safePh = clampNumber(Number(rec.ph ?? 7.0), 3.0, 11.0);

      return {
        id: rec.id,
        fieldName: rec.fieldName,
        date: rec.date,
        ph: Number(safePh.toFixed(1)),
        moisturePercent: moisturePercent !== null ? Math.round(moisturePercent) : null,
        moistureOrigin,
        organicCarbon: Number(rec.organicCarbon ?? 0),
        nitrogen: Number(rec.nitrogen ?? 0),
        phosphorus: Number(rec.phosphorus ?? 0),
        potassium: Number(rec.potassium ?? 0),
        texture: rec.texture || 'Loamy',
        source: rec.source || 'laboratory',
        notes: rec.notes,
        healthScore: computeSoilHealthIndex(safePh, moisturePercent),
        phStatus: classifySoilPh(safePh),
        moistureStatus: classifySoilMoisture(moisturePercent),
      };
    });
}

/**
 * Generates pointy-top hexagon vertices around (cx, cy) and splits them cleanly
 * along the main vertical diagonal into Left (pH) and Right (Moisture) polygon paths
 * for custom D3.js geometric heatmap rendering.
 */
export function buildSplitHexagonPaths(
  cx: number,
  cy: number,
  radius: number,
): {
  fullHexPath: string;
  phHalfPath: string;
  moistureHalfPath: string;
  vertices: [number, number][];
} {
  // Angles starting from top vertex (-90 deg) clockwise every 60 deg
  const anglesDeg = [-90, -30, 30, 90, 150, 210];
  const vertices: [number, number][] = anglesDeg.map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return [
      Number((cx + radius * Math.cos(rad)).toFixed(2)),
      Number((cy + radius * Math.sin(rad)).toFixed(2)),
    ];
  });

  const [top, topRight, bottomRight, bottom, bottomLeft, topLeft] = vertices;

  const fullHexPath = `M${top[0]},${top[1]} L${topRight[0]},${topRight[1]} L${bottomRight[0]},${bottomRight[1]} L${bottom[0]},${bottom[1]} L${bottomLeft[0]},${bottomLeft[1]} L${topLeft[0]},${topLeft[1]} Z`;
  const phHalfPath = `M${top[0]},${top[1]} L${bottom[0]},${bottom[1]} L${bottomLeft[0]},${bottomLeft[1]} L${topLeft[0]},${topLeft[1]} Z`;
  const moistureHalfPath = `M${top[0]},${top[1]} L${topRight[0]},${topRight[1]} L${bottomRight[0]},${bottomRight[1]} L${bottom[0]},${bottom[1]} Z`;

  return { fullHexPath, phHalfPath, moistureHalfPath, vertices };
}

/**
 * Custom D3 SVG water-droplet path centered near (0, 0) for moisture saturation glyph.
 */
export function buildMoistureDropletPath(scaleRadius: number): string {
  const r = clampNumber(scaleRadius, 3, 24);
  const topY = -r * 1.25;
  const bottomY = r * 0.85;
  const ctrlX = r * 0.95;
  const ctrlY = r * 0.25;
  return `M 0 ${topY.toFixed(2)} C ${ctrlX.toFixed(2)} ${ctrlY.toFixed(2)}, ${ctrlX.toFixed(2)} ${bottomY.toFixed(2)}, 0 ${bottomY.toFixed(2)} C ${(-ctrlX).toFixed(2)} ${bottomY.toFixed(2)}, ${(-ctrlX).toFixed(2)} ${ctrlY.toFixed(2)}, 0 ${topY.toFixed(2)} Z`;
}

export interface SoilTrendPoint {
  id: string;
  fieldName: string;
  date: string;
  ph: number;
  moisturePercent: number | null;
  healthScore: number;
  moistureOrigin: 'soil-record' | 'irrigation-log' | 'unrecorded';
}

export interface SoilTrendSummary {
  count: number;
  phDelta: number;
  phDirection: 'Rising' | 'Falling' | 'Stable';
  moistureDelta: number | null;
  moistureDirection: 'Rising' | 'Falling' | 'Stable' | 'Insufficient Data';
  minPh: number;
  maxPh: number;
  avgPh: number;
  avgMoisture: number | null;
}

/**
 * Builds an ascending chronological time-series of soil pH and moisture readings
 * suitable for overlaying historical trend lines directly onto the D3 heatmap.
 */
export function buildSoilTrendSeries(
  soilRecords: SoilRecord[],
  irrigationLogs: IrrigationLog[] = [],
  fieldFilter = 'ALL',
): SoilTrendPoint[] {
  const normalizedFilter = (fieldFilter || 'ALL').trim().toLowerCase();
  const cells = buildSoilHeatmapCells(soilRecords, irrigationLogs);
  const filtered =
    normalizedFilter && normalizedFilter !== 'all'
      ? cells.filter((c) => c.fieldName.trim().toLowerCase() === normalizedFilter)
      : cells;

  return [...filtered]
    .sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.fieldName.localeCompare(b.fieldName))
    .map((c) => ({
      id: c.id,
      fieldName: c.fieldName,
      date: c.date,
      ph: c.ph,
      moisturePercent: c.moisturePercent,
      healthScore: c.healthScore,
      moistureOrigin: c.moistureOrigin,
    }));
}

export function computeTrendSummary(points: SoilTrendPoint[]): SoilTrendSummary {
  if (points.length === 0) {
    return {
      count: 0,
      phDelta: 0,
      phDirection: 'Stable',
      moistureDelta: null,
      moistureDirection: 'Insufficient Data',
      minPh: 0,
      maxPh: 0,
      avgPh: 0,
      avgMoisture: null,
    };
  }

  const firstPh = points[0].ph;
  const lastPh = points[points.length - 1].ph;
  const phDelta = Number((lastPh - firstPh).toFixed(2));
  const phDirection: SoilTrendSummary['phDirection'] =
    phDelta >= 0.15 ? 'Rising' : phDelta <= -0.15 ? 'Falling' : 'Stable';

  const phValues = points.map((p) => p.ph);
  const minPh = Math.min(...phValues);
  const maxPh = Math.max(...phValues);
  const avgPh = Number((phValues.reduce((acc, v) => acc + v, 0) / phValues.length).toFixed(1));

  const moisturePts = points.filter(
    (p): p is SoilTrendPoint & { moisturePercent: number } => p.moisturePercent !== null,
  );

  let moistureDelta: number | null = null;
  let moistureDirection: SoilTrendSummary['moistureDirection'] = 'Insufficient Data';
  let avgMoisture: number | null = null;

  if (moisturePts.length > 0) {
    avgMoisture = Math.round(
      moisturePts.reduce((acc, p) => acc + p.moisturePercent, 0) / moisturePts.length,
    );
  }
  if (moisturePts.length >= 2) {
    moistureDelta = Math.round(
      moisturePts[moisturePts.length - 1].moisturePercent - moisturePts[0].moisturePercent,
    );
    moistureDirection =
      moistureDelta >= 3 ? 'Rising' : moistureDelta <= -3 ? 'Falling' : 'Stable';
  }

  return {
    count: points.length,
    phDelta,
    phDirection,
    moistureDelta,
    moistureDirection,
    minPh: Number(minPh.toFixed(1)),
    maxPh: Number(maxPh.toFixed(1)),
    avgPh,
    avgMoisture,
  };
}

