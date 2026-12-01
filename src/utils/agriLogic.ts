import type {
  CropRecommendationResult,
  CropSuitabilityInput,
  ExpenseCategory,
  ExpenseRecord,
  FarmField,
  FarmTask,
  FarmerProfile,
  GrowthStageName,
  Language,
  MandiPriceRow,
  RevenueRecord,
  SoilRecord,
  SuccessStory,
  WeatherData,
} from '../types/agri';

export const GROWTH_STAGES: GrowthStageName[] = [
  'Seed',
  'Germination',
  'Small plant',
  'Growing crop',
  'Flowering',
  'Mature crop',
  'Harvest',
];

export interface FinanceSummary {
  totalExpenses: number;
  estimatedRevenue: number;
  estimatedProfit: number;
  byCategory: Record<ExpenseCategory, number>;
  byCrop: {
    crop: string;
    expenses: number;
    revenue: number;
    profit: number;
  }[];
}

export function calculateFinanceSummary(
  expenses: ExpenseRecord[],
  revenues: RevenueRecord[],
): FinanceSummary {
  const categories: ExpenseCategory[] = [
    'Seeds',
    'Fertilizers',
    'Pesticides',
    'Labour',
    'Irrigation',
    'Electricity',
    'Equipment',
    'Transportation',
    'Storage',
    'Other',
  ];

  const byCategory = categories.reduce(
    (acc, cat) => {
      acc[cat] = 0;
      return acc;
    },
    {} as Record<ExpenseCategory, number>,
  );

  const cropMap = new Map<string, { expenses: number; revenue: number }>();

  let totalExpenses = 0;
  for (const exp of expenses) {
    const amount = Number.isFinite(exp.amount) && exp.amount > 0 ? exp.amount : 0;
    totalExpenses += amount;
    if (byCategory[exp.category] !== undefined) {
      byCategory[exp.category] += amount;
    } else {
      byCategory.Other += amount;
    }
    const cropKey = exp.crop.trim() || 'General Farm';
    const current = cropMap.get(cropKey) ?? { expenses: 0, revenue: 0 };
    current.expenses += amount;
    cropMap.set(cropKey, current);
  }

  let estimatedRevenue = 0;
  for (const rev of revenues) {
    const qty = Number.isFinite(rev.expectedQuantityQuintals) && rev.expectedQuantityQuintals > 0 ? rev.expectedQuantityQuintals : 0;
    const price = Number.isFinite(rev.expectedPricePerQuintal) && rev.expectedPricePerQuintal > 0 ? rev.expectedPricePerQuintal : 0;
    const rowRev = Math.round(qty * price);
    estimatedRevenue += rowRev;
    const cropKey = rev.crop.trim() || 'General Farm';
    const current = cropMap.get(cropKey) ?? { expenses: 0, revenue: 0 };
    current.revenue += rowRev;
    cropMap.set(cropKey, current);
  }

  const byCrop = Array.from(cropMap.entries()).map(([crop, vals]) => ({
    crop,
    expenses: Math.round(vals.expenses),
    revenue: Math.round(vals.revenue),
    profit: Math.round(vals.revenue - vals.expenses),
  }));

  return {
    totalExpenses: Math.round(totalExpenses),
    estimatedRevenue: Math.round(estimatedRevenue),
    estimatedProfit: Math.round(estimatedRevenue - totalExpenses),
    byCategory,
    byCrop,
  };
}

export interface SeedPlanResult {
  crop: string;
  areaAcres: number;
  recommendedSeedKg: number;
  spacingCm: string;
  estimatedSeedCostInr: number;
  germinationDays: string;
}

const SEED_REFERENCE: Record<
  string,
  { kgPerAcre: number; spacingCm: string; costPerKg: number; germinationDays: string }
> = {
  Wheat: { kgPerAcre: 40, spacingCm: '20 cm row-to-row', costPerKg: 48, germinationDays: '5–7 days' },
  Rice: { kgPerAcre: 16, spacingCm: '20 × 15 cm', costPerKg: 65, germinationDays: '4–6 days' },
  Maize: { kgPerAcre: 8, spacingCm: '60 × 20 cm', costPerKg: 280, germinationDays: '4–5 days' },
  Mustard: { kgPerAcre: 2, spacingCm: '30 × 10 cm', costPerKg: 190, germinationDays: '4–6 days' },
  Chickpea: { kgPerAcre: 32, spacingCm: '30 × 10 cm', costPerKg: 110, germinationDays: '6–8 days' },
  Cotton: { kgPerAcre: 2, spacingCm: '90 × 60 cm', costPerKg: 850, germinationDays: '5–7 days' },
  Tomato: { kgPerAcre: 0.15, spacingCm: '60 × 45 cm', costPerKg: 4200, germinationDays: '6–9 days' },
  Potato: { kgPerAcre: 800, spacingCm: '60 × 20 cm (tubers)', costPerKg: 28, germinationDays: '12–18 days' },
};

export function calculateSeedPlan(crop: string, areaAcres: number): SeedPlanResult {
  const safeAcres = Number.isFinite(areaAcres) && areaAcres > 0 ? areaAcres : 1;
  const spec = SEED_REFERENCE[crop] ?? {
    kgPerAcre: 12,
    spacingCm: '30 × 15 cm',
    costPerKg: 120,
    germinationDays: '5–8 days',
  };
  const recommendedSeedKg = Number((spec.kgPerAcre * safeAcres).toFixed(2));
  const estimatedSeedCostInr = Math.round(recommendedSeedKg * spec.costPerKg);
  return {
    crop,
    areaAcres: safeAcres,
    recommendedSeedKg,
    spacingCm: spec.spacingCm,
    estimatedSeedCostInr,
    germinationDays: spec.germinationDays,
  };
}

export interface EMICalculation {
  monthlyEmi: number;
  totalInterest: number;
  totalPayment: number;
}

export function calculateEMI(
  principal: number,
  annualRatePct: number,
  tenureMonths: number,
): EMICalculation {
  const p = Number.isFinite(principal) && principal > 0 ? principal : 0;
  const n = Number.isFinite(tenureMonths) && tenureMonths > 0 ? Math.round(tenureMonths) : 1;
  const r = Number.isFinite(annualRatePct) && annualRatePct > 0 ? annualRatePct / 12 / 100 : 0;

  if (p === 0) {
    return { monthlyEmi: 0, totalInterest: 0, totalPayment: 0 };
  }
  if (r === 0) {
    const emi = Math.round(p / n);
    return { monthlyEmi: emi, totalInterest: 0, totalPayment: p };
  }

  const factor = Math.pow(1 + r, n);
  const monthlyEmi = Math.round((p * r * factor) / (factor - 1));
  const totalPayment = monthlyEmi * n;
  const totalInterest = Math.max(0, totalPayment - p);

  return { monthlyEmi, totalInterest, totalPayment };
}

export interface CropLifecycleProgress {
  stage: GrowthStageName;
  stageIndex: number;
  daysElapsed: number;
  progressPercent: number;
}

export function getCropLifecycleStage(
  sowingDateIso: string,
  expectedHarvestDays: number,
  nowIso?: string,
): CropLifecycleProgress {
  const sowMs = Date.parse(sowingDateIso);
  const nowMs = nowIso ? Date.parse(nowIso) : Date.now();
  const totalDays = Number.isFinite(expectedHarvestDays) && expectedHarvestDays > 14 ? expectedHarvestDays : 120;

  if (!Number.isFinite(sowMs) || !Number.isFinite(nowMs)) {
    return { stage: 'Seed', stageIndex: 0, daysElapsed: 0, progressPercent: 5 };
  }

  const daysElapsed = Math.max(0, Math.floor((nowMs - sowMs) / (1000 * 60 * 60 * 24)));
  const ratio = Math.min(1, daysElapsed / totalDays);

  let stageIndex = 0;
  if (ratio < 0.05) stageIndex = 0;
  else if (ratio < 0.14) stageIndex = 1;
  else if (ratio < 0.30) stageIndex = 2;
  else if (ratio < 0.58) stageIndex = 3;
  else if (ratio < 0.78) stageIndex = 4;
  else if (ratio < 0.94) stageIndex = 5;
  else stageIndex = 6;

  return {
    stage: GROWTH_STAGES[stageIndex],
    stageIndex,
    daysElapsed,
    progressPercent: Math.round(Math.max(4, ratio * 100)),
  };
}

interface CropAgronomicProfile {
  crop: string;
  seasons: ('Kharif' | 'Rabi' | 'Zaid')[];
  soils: string[];
  phMin: number;
  phMax: number;
  waterNeed: 'Low' | 'Moderate' | 'High';
  durationDays: number;
  sowingPeriod: string;
  costPerAcreInr: number;
  yieldQuintalsPerAcre: [number, number];
  avgPricePerQuintal: number;
  challenges: string[];
}

const CROP_PROFILES: CropAgronomicProfile[] = [
  {
    crop: 'Wheat (HD-2967 / DBW-187)',
    seasons: ['Rabi'],
    soils: ['Loamy', 'Clay Loam', 'Alluvial'],
    phMin: 6.0,
    phMax: 7.8,
    waterNeed: 'Moderate',
    durationDays: 135,
    sowingPeriod: 'November – Mid December',
    costPerAcreInr: 18500,
    yieldQuintalsPerAcre: [18, 22],
    avgPricePerQuintal: 2275,
    challenges: ['Yellow rust in humid winters', 'Terminal heat stress if sown late'],
  },
  {
    crop: 'Paddy / Rice (Basmati / PR-126)',
    seasons: ['Kharif'],
    soils: ['Clay', 'Clay Loam', 'Alluvial', 'Loamy'],
    phMin: 5.5,
    phMax: 7.5,
    waterNeed: 'High',
    durationDays: 125,
    sowingPeriod: 'June – July',
    costPerAcreInr: 23000,
    yieldQuintalsPerAcre: [20, 26],
    avgPricePerQuintal: 2300,
    challenges: ['High water requirement', 'Brown plant hopper & blast monitoring'],
  },
  {
    crop: 'Mustard (RH-749 / Giriraj)',
    seasons: ['Rabi'],
    soils: ['Sandy Loam', 'Loamy', 'Alluvial'],
    phMin: 6.0,
    phMax: 8.0,
    waterNeed: 'Low',
    durationDays: 120,
    sowingPeriod: 'October – Early November',
    costPerAcreInr: 11500,
    yieldQuintalsPerAcre: [7, 10],
    avgPricePerQuintal: 5650,
    challenges: ['Aphid infestation during flowering', 'Frost sensitivity in January'],
  },
  {
    crop: 'Chickpea / Chana (JG-11 / Pusa 372)',
    seasons: ['Rabi'],
    soils: ['Sandy Loam', 'Black Cotton', 'Loamy'],
    phMin: 6.0,
    phMax: 8.2,
    waterNeed: 'Low',
    durationDays: 110,
    sowingPeriod: 'Mid October – November',
    costPerAcreInr: 12500,
    yieldQuintalsPerAcre: [7, 9],
    avgPricePerQuintal: 5440,
    challenges: ['Pod borer vigilance', 'Avoid excess irrigation at flowering'],
  },
  {
    crop: 'Maize (HQPM-1 / Hybrid)',
    seasons: ['Kharif', 'Rabi', 'Zaid'],
    soils: ['Loamy', 'Sandy Loam', 'Alluvial', 'Red Soil'],
    phMin: 5.8,
    phMax: 7.5,
    waterNeed: 'Moderate',
    durationDays: 100,
    sowingPeriod: 'June–July (Kharif) or Feb–Mar (Spring)',
    costPerAcreInr: 16500,
    yieldQuintalsPerAcre: [20, 28],
    avgPricePerQuintal: 2225,
    challenges: ['Fall armyworm scouting in early vegetative stage', 'Requires well-drained soil'],
  },
  {
    crop: 'Moong / Green Gram (Virat / IPM 2-3)',
    seasons: ['Zaid', 'Kharif'],
    soils: ['Sandy Loam', 'Loamy', 'Alluvial', 'Red Soil'],
    phMin: 6.2,
    phMax: 7.8,
    waterNeed: 'Low',
    durationDays: 68,
    sowingPeriod: 'March–April (Zaid) or July (Kharif)',
    costPerAcreInr: 9500,
    yieldQuintalsPerAcre: [4, 6],
    avgPricePerQuintal: 8558,
    challenges: ['Yellow mosaic virus vector (whitefly) control', 'Synchronous pod picking'],
  },
  {
    crop: 'Cotton (Bt Hybrid / Desi)',
    seasons: ['Kharif'],
    soils: ['Black Cotton', 'Clay Loam', 'Alluvial'],
    phMin: 6.0,
    phMax: 8.3,
    waterNeed: 'Moderate',
    durationDays: 165,
    sowingPeriod: 'May – June',
    costPerAcreInr: 24500,
    yieldQuintalsPerAcre: [8, 12],
    avgPricePerQuintal: 7121,
    challenges: ['Pink bollworm pheromone traps needed', 'Waterlogging damage in heavy clay'],
  },
];

export function evaluateCropSuitability(
  input: CropSuitabilityInput,
): CropRecommendationResult[] {
  const area = Number.isFinite(input.landAreaAcres) && input.landAreaAcres > 0 ? input.landAreaAcres : 1;
  const budget = Number.isFinite(input.budgetInr) && input.budgetInr > 0 ? input.budgetInr : 25000;

  return CROP_PROFILES.map((profile) => {
    let score = 45;
    if (profile.seasons.includes(input.season)) score += 25;
    if (profile.soils.some((s) => s.toLowerCase() === input.soilType.toLowerCase())) score += 15;
    if (input.ph >= profile.phMin && input.ph <= profile.phMax) score += 10;
    else if (Math.abs(input.ph - (profile.phMin + profile.phMax) / 2) <= 1.0) score += 4;

    if (input.waterAvailability === 'High') score += 5;
    else if (input.waterAvailability === 'Moderate' && profile.waterNeed !== 'High') score += 5;
    else if (input.waterAvailability === 'Low' && profile.waterNeed === 'Low') score += 8;
    else if (input.waterAvailability === 'Low' && profile.waterNeed === 'High') score -= 22;

    const totalCost = Math.round(profile.costPerAcreInr * area);
    if (totalCost <= budget) score += 5;
    else score -= 8;

    if (input.nitrogen < 180 && profile.crop.includes('Chickpea')) score += 4;

    const clampedScore = Math.max(15, Math.min(98, score));
    const minYield = Number((profile.yieldQuintalsPerAcre[0] * area).toFixed(1));
    const maxYield = Number((profile.yieldQuintalsPerAcre[1] * area).toFixed(1));
    const minRev = Math.round(minYield * profile.avgPricePerQuintal);
    const maxRev = Math.round(maxYield * profile.avgPricePerQuintal);

    return {
      crop: profile.crop,
      suitabilityScore: clampedScore,
      sowingPeriod: profile.sowingPeriod,
      durationDays: profile.durationDays,
      waterNeed: profile.waterNeed,
      soilFit: profile.soils.includes(input.soilType) ? `Well-suited for ${input.soilType}` : `Moderate fit (${profile.soils.slice(0, 2).join(', ')} preferred)`,
      estimatedCostInr: totalCost,
      expectedYieldQuintals: `${minYield}–${maxYield} qtl`,
      estimatedRevenueRangeInr: `₹${minRev.toLocaleString('en-IN')}–₹${maxRev.toLocaleString('en-IN')}`,
      challenges: profile.challenges,
      isEstimateLabel: 'Agronomic estimate (yields & prices vary with weather and local mandi rates)',
    };
  }).sort((a, b) => b.suitabilityScore - a.suitabilityScore);
}

export interface TodayRecommendation {
  id: string;
  title: string;
  detail: string;
  basis: 'Verified Farm & Weather Data' | 'General Agronomic Guidance';
  priority: 'high' | 'normal';
  actionRoute: 'irrigation' | 'pests' | 'fertilizer' | 'weather' | 'calendar' | 'soil';
}

export function generateTodayRecommendations(
  profile: FarmerProfile | null,
  fields: FarmField[],
  weather: WeatherData | null,
  tasks: FarmTask[],
  soilRecords: SoilRecord[],
): TodayRecommendation[] {
  const recs: TodayRecommendation[] = [];

  if (weather) {
    const rainProb = weather.current.precipitationProb;
    const wind = weather.current.windSpeed;
    const temp = weather.current.temperature;

    if (rainProb >= 55) {
      recs.push({
        id: 'rec-rain-irrigation',
        title: 'Hold irrigation & check field drainage',
        detail: `${weather.locationName} shows ${rainProb}% rain likelihood. Delay scheduled watering and clear bund channels.`,
        basis: 'Verified Farm & Weather Data',
        priority: 'high',
        actionRoute: 'weather',
      });
    } else if (temp >= 34) {
      recs.push({
        id: 'rec-heat-stress',
        title: 'Irrigate during early morning or evening',
        detail: `Temperature is ${Math.round(temp)}°C in ${weather.locationName}. Check topsoil moisture before midday heat.`,
        basis: 'Verified Farm & Weather Data',
        priority: 'high',
        actionRoute: 'irrigation',
      });
    } else {
      recs.push({
        id: 'rec-soil-moisture',
        title: 'Check soil moisture before irrigation',
        detail: `Current weather is ${Math.round(temp)}°C with ${weather.current.humidity}% humidity. Verify root-zone moisture at 10 cm depth.`,
        basis: 'Verified Farm & Weather Data',
        priority: 'normal',
        actionRoute: 'irrigation',
      });
    }

    if (wind >= 15) {
      recs.push({
        id: 'rec-wind-spray',
        title: 'Avoid foliar spraying in strong winds',
        detail: `Wind speed is ${Math.round(wind)} km/h. Postpone pesticide or foliar nutrient sprays to avoid drift loss.`,
        basis: 'Verified Farm & Weather Data',
        priority: 'high',
        actionRoute: 'pests',
      });
    }
  } else {
    recs.push({
      id: 'rec-general-moisture',
      title: 'Check soil moisture and weather before watering',
      detail: 'Connect live weather for your district to receive rainfall-adjusted irrigation timing.',
      basis: 'General Agronomic Guidance',
      priority: 'normal',
      actionRoute: 'weather',
    });
  }

  if (fields.length > 0) {
    const primary = fields[0];
    const stageInfo = getCropLifecycleStage(primary.sowingDate, primary.expectedHarvestDays);
    recs.push({
      id: 'rec-stage-check',
      title: `Inspect ${primary.currentCrop} (${stageInfo.stage} stage)`,
      detail: `${primary.name} is ${stageInfo.daysElapsed} days from sowing. Inspect underside of leaves for early pest or fungal spots.`,
      basis: 'Verified Farm & Weather Data',
      priority: 'normal',
      actionRoute: 'pests',
    });
  } else {
    recs.push({
      id: 'rec-add-field',
      title: 'Add your active crop field for stage tracking',
      detail: 'Register field name, sowing date, and soil type under My Farm to unlock stage-specific reminders.',
      basis: 'General Agronomic Guidance',
      priority: 'normal',
      actionRoute: 'calendar',
    });
  }

  const pendingTasks = tasks.filter((t) => !t.completed);
  if (pendingTasks.length > 0) {
    recs.push({
      id: 'rec-pending-task',
      title: `Upcoming farm activity: ${pendingTasks[0].title}`,
      detail: `Scheduled for ${pendingTasks[0].fieldName} (${pendingTasks[0].stage}) on ${pendingTasks[0].dueDate}.`,
      basis: 'Verified Farm & Weather Data',
      priority: 'normal',
      actionRoute: 'calendar',
    });
  }

  if (soilRecords.length === 0 && profile) {
    recs.push({
      id: 'rec-soil-test',
      title: 'Record latest Soil Health Card values',
      detail: 'Enter lab pH and N-P-K numbers in Soil Health for accurate fertilizer budgeting.',
      basis: 'General Agronomic Guidance',
      priority: 'normal',
      actionRoute: 'soil',
    });
  }

  return recs.slice(0, 5);
}

export function validateExpenseInput(input: {
  crop: string;
  amount: number;
  date: string;
}): string | null {
  if (!input.crop.trim()) return 'Please specify the crop or farm section.';
  if (!Number.isFinite(input.amount) || input.amount <= 0) return 'Amount must be greater than ₹0.';
  if (!input.date.trim()) return 'Please select an expense date.';
  return null;
}

export function validateListingInput(input: {
  crop: string;
  quantityQuintals: number;
  pricePerQuintal: number;
  location: string;
}): string | null {
  if (!input.crop.trim()) return 'Crop name is required.';
  if (!Number.isFinite(input.quantityQuintals) || input.quantityQuintals <= 0) {
    return 'Quantity must be greater than 0 quintals.';
  }
  if (!Number.isFinite(input.pricePerQuintal) || input.pricePerQuintal <= 0) {
    return 'Asking price per quintal must be greater than ₹0.';
  }
  if (!input.location.trim()) return 'Location is required.';
  return null;
}

// =========================================================================
// Authentic Identity Validation (Anti-Random-Name & Anti-Fake-Email Gate)
// =========================================================================

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'guerrillamail.com',
  'yopmail.com',
  'trashmail.com',
  'fakeinbox.com',
  'sharklasers.com',
  'throwawaymail.com',
  'getnada.com',
  'maildrop.cc',
  'dispostable.com',
  'mailnesia.com',
  'example.com',
  'example.org',
  'test.com',
  'fake.com',
  'invalid.com',
  'localhost',
]);

const PLACEHOLDER_NAMES = new Set([
  'test',
  'testing',
  'user',
  'demo',
  'admin',
  'asdf',
  'asdfgh',
  'qwerty',
  'qwer',
  'zxcv',
  'abcd',
  'abc',
  'xyz',
  'fake',
  'random',
  'anonymous',
  'anon',
  'guest',
  'nobody',
  'unknown',
  'none',
  'null',
  'undefined',
  'farmer',
  'customer',
  'buyer',
  'name',
  'firstname',
  'fullname',
  'sample',
  'bot',
]);

export function validateAuthenticName(rawName: string): { valid: boolean; reason?: string } {
  const cleaned = String(rawName ?? '').trim().replace(/\s+/g, ' ');
  if (cleaned.length < 3 || cleaned.length > 80) {
    return { valid: false, reason: 'Please enter your real full name (at least 3 characters).' };
  }
  if (/\d/.test(cleaned)) {
    return { valid: false, reason: 'Names cannot contain numbers or random digits.' };
  }
  if (/[^a-zA-Z\u0900-\u097F\u0980-\u09FF.\s'-]/.test(cleaned)) {
    return { valid: false, reason: 'Please enter a valid personal name without special symbols.' };
  }
  const lettersOnly = cleaned.replace(/[^a-zA-Z\u0900-\u097F\u0980-\u09FF]/g, '');
  if (lettersOnly.length < 3) {
    return { valid: false, reason: 'Please enter your real name (minimum 3 letters).' };
  }
  const lower = cleaned.toLowerCase();
  const tokens = lower.split(/\s+/).filter(Boolean);
  if (tokens.some((tok) => PLACEHOLDER_NAMES.has(tok))) {
    return { valid: false, reason: 'Placeholder or random test names (like "test", "asdf", "user") are not allowed.' };
  }
  // Reject repeated characters like "aaaa" or "zzzz"
  if (/(.)\1{2,}/i.test(lettersOnly)) {
    return { valid: false, reason: 'Please enter a genuine personal name instead of repeated characters.' };
  }
  // For Latin script tokens >= 4 chars, reject keyboard mash without vowels (e.g. "xkcdz", "ghjkl")
  for (const tok of tokens) {
    if (/^[a-z]+$/.test(tok) && tok.length >= 4 && !/[aeiouy]/.test(tok)) {
      return { valid: false, reason: 'Please enter a real name rather than random keyboard characters.' };
    }
    if (/^[a-z]+$/.test(tok) && tok.length >= 6 && /[bcdfghjklmnpqrstvwxz]{5,}/.test(tok)) {
      return { valid: false, reason: 'Please enter a valid real name.' };
    }
  }
  return { valid: true };
}

export function validateAuthenticEmail(rawEmail: string): { valid: boolean; reason?: string } {
  const email = String(rawEmail ?? '').trim().toLowerCase();
  if (!email || email.length > 160) {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }
  const match = email.match(/^([a-z0-9._%+-]+)@([a-z0-9.-]+\.[a-z]{2,})$/);
  if (!match) {
    return { valid: false, reason: 'Enter a valid email address (e.g. name@gmail.com).' };
  }
  const localPart = match[1];
  const domain = match[2];
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain) || domain.endsWith('.test') || domain.endsWith('.example')) {
    return { valid: false, reason: `Disposable or fake email domain (${domain}) is not permitted. Use a real Google, Apple, or personal email.` };
  }
  if (
    localPart.length < 2 ||
    /^(test|fake|asdf|qwerty|12345|noreply|spam|temp)$/i.test(localPart) ||
    /(.)\1{4,}/.test(localPart)
  ) {
    return { valid: false, reason: 'Please use your real personal email address (fake/test email addresses are blocked).' };
  }
  return { valid: true };
}

export function validateAuthenticIdentity(
  name: string,
  email: string,
): { valid: boolean; reason?: string } {
  const nameCheck = validateAuthenticName(name);
  if (!nameCheck.valid) return nameCheck;
  const emailCheck = validateAuthenticEmail(email);
  if (!emailCheck.valid) return emailCheck;
  return { valid: true };
}

// =========================================================================
// Market Price Analysis & AI Pre-Listing Anti-Scam Check
// =========================================================================

export interface MarketPriceAnalysis {
  matchedCrop: string | null;
  matchedMandi: string | null;
  minPrice: number | null;
  modalPrice: number | null;
  maxPrice: number | null;
  deltaPctFromModal: number | null;
  band: 'below-floor' | 'competitive' | 'premium' | 'overpriced' | 'no-benchmark';
  guidance: string;
}

const CROP_ALIASES: Record<string, string[]> = {
  wheat: ['wheat', 'gehu', 'sharbati', 'hd-2967', 'lokwan'],
  basmati: ['basmati', '1121', 'pusa basmati'],
  rice: ['rice', 'paddy', 'dhan', 'chawal', 'sona masoori'],
  mustard: ['mustard', 'sarso', 'sarson', 'rapeseed'],
  onion: ['onion', 'pyaz', 'kanda'],
  chickpea: ['chickpea', 'chana', 'gram', 'kabuli'],
  turmeric: ['turmeric', 'haldi', 'curcumin'],
  maize: ['maize', 'corn', 'makka'],
  cotton: ['cotton', 'kapas'],
};

export function analyzeMarketPricePosition(
  cropName: string,
  askingPricePerQuintal: number,
  benchmarks: MandiPriceRow[],
): MarketPriceAnalysis {
  const q = String(cropName ?? '').trim().toLowerCase();
  if (!q) {
    return {
      matchedCrop: null,
      matchedMandi: null,
      minPrice: null,
      modalPrice: null,
      maxPrice: null,
      deltaPctFromModal: null,
      band: 'no-benchmark',
      guidance: 'Enter a crop name to compare your asking rate against regional mandi benchmarks.',
    };
  }

  let match = benchmarks.find((b) => {
    const bc = b.crop.toLowerCase();
    return bc === q || bc.includes(q) || q.includes(bc.split('(')[0].trim());
  });

  if (!match) {
    for (const [, aliases] of Object.entries(CROP_ALIASES)) {
      if (aliases.some((alias) => q.includes(alias))) {
        match = benchmarks.find((b) => aliases.some((alias) => b.crop.toLowerCase().includes(alias)));
        if (match) break;
      }
    }
  }

  if (!match) {
    return {
      matchedCrop: null,
      matchedMandi: null,
      minPrice: null,
      modalPrice: null,
      maxPrice: null,
      deltaPctFromModal: null,
      band: 'no-benchmark',
      guidance: 'No direct mandi benchmark row matched; AI Survey will evaluate price reasonableness directly.',
    };
  }

  if (!Number.isFinite(askingPricePerQuintal) || askingPricePerQuintal <= 0) {
    return {
      matchedCrop: match.crop,
      matchedMandi: `${match.mandi}, ${match.state}`,
      minPrice: match.minPrice,
      modalPrice: match.modalPrice,
      maxPrice: match.maxPrice,
      deltaPctFromModal: null,
      band: 'competitive',
      guidance: `Reference range for ${match.crop}: ₹${match.minPrice}–₹${match.maxPrice}/qtl (Modal ₹${match.modalPrice}/qtl).`,
    };
  }

  const deltaPct = Math.round(((askingPricePerQuintal - match.modalPrice) / match.modalPrice) * 100);

  if (askingPricePerQuintal < match.minPrice * 0.45) {
    return {
      matchedCrop: match.crop,
      matchedMandi: `${match.mandi}, ${match.state}`,
      minPrice: match.minPrice,
      modalPrice: match.modalPrice,
      maxPrice: match.maxPrice,
      deltaPctFromModal: deltaPct,
      band: 'below-floor',
      guidance: `Alert: ₹${askingPricePerQuintal}/qtl is ${Math.abs(deltaPct)}% below Mandi Modal (₹${match.modalPrice}). Unrealistically low bait prices are flagged by anti-scam protection.`,
    };
  }

  if (askingPricePerQuintal > match.maxPrice * 1.8) {
    return {
      matchedCrop: match.crop,
      matchedMandi: `${match.mandi}, ${match.state}`,
      minPrice: match.minPrice,
      modalPrice: match.modalPrice,
      maxPrice: match.maxPrice,
      deltaPctFromModal: deltaPct,
      band: 'overpriced',
      guidance: `Asking ₹${askingPricePerQuintal}/qtl is ${deltaPct}% above Mandi Modal (₹${match.modalPrice}). Consider aligning closer to ₹${match.modalPrice}–₹${match.maxPrice}/qtl to attract buyers.`,
    };
  }

  if (askingPricePerQuintal <= match.maxPrice) {
    return {
      matchedCrop: match.crop,
      matchedMandi: `${match.mandi}, ${match.state}`,
      minPrice: match.minPrice,
      modalPrice: match.modalPrice,
      maxPrice: match.maxPrice,
      deltaPctFromModal: deltaPct,
      band: 'competitive',
      guidance: `Well positioned (${deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`} vs Mandi Modal ₹${match.modalPrice}/qtl). Fair direct-from-farm rate.`,
    };
  }

  return {
    matchedCrop: match.crop,
    matchedMandi: `${match.mandi}, ${match.state}`,
    minPrice: match.minPrice,
    modalPrice: match.modalPrice,
    maxPrice: match.maxPrice,
    deltaPctFromModal: deltaPct,
    band: 'premium',
    guidance: `Premium pricing (+${deltaPct}% above Mandi Modal ₹${match.modalPrice}/qtl). Justify with organic certification or graded quality.`,
  };
}

export interface CropSurveyPreCheckResult {
  passed: boolean;
  riskLevel: 'low' | 'medium' | 'high';
  flags: string[];
  priceAnalysis: MarketPriceAnalysis;
}

const SCAM_PHRASES = [
  'advance payment',
  'pay advance',
  'upi advance',
  'token money first',
  'registration fee',
  'pay first',
  'send deposit',
  'urgent deposit',
  'whatsapp only',
  'lottery',
  'guaranteed double',
  'crypto',
  'gift card',
];

export function evaluateCropSurveyPreCheck(input: {
  crop: string;
  quantityQuintals: number;
  pricePerQuintal: number;
  description: string;
  survey: {
    harvestStatus: string;
    moisturePercent: number;
    inspectionAllowed: boolean;
    originDistrict: string;
  };
  benchmarks: MandiPriceRow[];
}): CropSurveyPreCheckResult {
  const flags: string[] = [];
  const priceAnalysis = analyzeMarketPricePosition(input.crop, input.pricePerQuintal, input.benchmarks);

  if (!input.survey.inspectionAllowed) {
    flags.push('Buyers must be allowed physical or sample inspection before payment to prevent advance-payment scams.');
  }

  const combinedText = `${input.crop} ${input.description}`.toLowerCase();
  for (const phrase of SCAM_PHRASES) {
    if (combinedText.includes(phrase)) {
      flags.push(`Suspicious advance-payment or off-platform scam wording detected ("${phrase}").`);
    }
  }

  if (input.description.trim().length < 15) {
    flags.push('Please provide at least 15 characters describing harvest quality, variety, and storage condition.');
  }

  if (!Number.isFinite(input.quantityQuintals) || input.quantityQuintals <= 0 || input.quantityQuintals > 5000) {
    flags.push('Quantity must be between 1 and 5,000 quintals for direct farmer listings.');
  }

  if (
    !Number.isFinite(input.survey.moisturePercent) ||
    input.survey.moisturePercent < 2 ||
    input.survey.moisturePercent > 90
  ) {
    flags.push('Enter a realistic crop moisture percentage (2%–90%).');
  }

  if (!input.survey.originDistrict.trim() || input.survey.originDistrict.trim().length < 2) {
    flags.push('Origin district is required in the crop verification survey.');
  }

  if (priceAnalysis.band === 'below-floor') {
    flags.push(
      `Price ₹${input.pricePerQuintal}/qtl is unrealistically far below mandi floor (₹${priceAnalysis.minPrice}/qtl), a common bait-scam indicator.`,
    );
  }
  if (priceAnalysis.maxPrice && input.pricePerQuintal > priceAnalysis.maxPrice * 3) {
    flags.push(
      `Price ₹${input.pricePerQuintal}/qtl exceeds 300% of regional mandi ceiling (₹${priceAnalysis.maxPrice}/qtl).`,
    );
  }

  const riskLevel: 'low' | 'medium' | 'high' =
    flags.length >= 2 || flags.some((f) => f.includes('scam') || f.includes('bait') || f.includes('inspection'))
      ? 'high'
      : flags.length === 1
        ? 'medium'
        : 'low';

  return {
    passed: flags.length === 0,
    riskLevel,
    flags,
    priceAnalysis,
  };
}

// =========================================================================
// Compulsory Farmer & Field Photo Upload Validation (Anti-Google / Anti-Stock)
// =========================================================================

const BLOCKED_EXTERNAL_IMAGE_HOSTS = [
  'images.google.',
  'google.com',
  'gstatic.com',
  'googleusercontent.com',
  'shutterstock.',
  'istockphoto.',
  'gettyimages.',
  'alamy.',
  'freepik.',
  'dreamstime.',
  '123rf.',
  'depositphotos.',
  'unsplash.',
  'pexels.',
  'pixabay.',
  'vecteezy.',
  'stock.adobe.',
  'wikimedia.',
  'wikipedia.',
];

const SUSPICIOUS_STOCK_FILENAMES = [
  'shutterstock',
  'istock',
  'gettyimages',
  'alamy',
  'freepik',
  'dreamstime',
  'depositphotos',
  'adobe_stock',
  'adobestock',
  'vecteezy',
  'stock-photo',
  'stock_photo',
  'google-image',
  'google_image',
];

export function checkImageFilenameNotStock(fileName?: string): { valid: boolean; reason?: string } {
  const clean = String(fileName ?? '').trim().toLowerCase();
  if (!clean) return { valid: true };
  for (const marker of SUSPICIOUS_STOCK_FILENAMES) {
    if (clean.includes(marker)) {
      return {
        valid: false,
        reason: `Stock or website-downloaded photo filename ("${marker}") is not allowed. Capture or upload your own original photograph.`,
      };
    }
  }
  return { valid: true };
}

export function validateUploadedFarmerPhotoDataUrl(
  photoUrl: string | undefined,
  opts: { required?: boolean; fileName?: string } = {},
): { valid: boolean; reason?: string } {
  const required = opts.required !== false;
  const trimmed = String(photoUrl ?? '').trim();

  if (!trimmed) {
    if (!required) return { valid: true };
    return {
      valid: false,
      reason: 'A real farmer photograph upload or camera capture is compulsory.',
    };
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('//') ||
    BLOCKED_EXTERNAL_IMAGE_HOSTS.some((h) => lower.includes(h))
  ) {
    return {
      valid: false,
      reason:
        'Google or external website image URLs are not allowed. Please upload or capture a real photo directly from your camera or device.',
    };
  }

  if (lower.startsWith('data:image/svg')) {
    return {
      valid: false,
      reason: 'Vector/SVG graphics are not accepted. Please upload a real camera photo (JPEG, PNG, or WEBP).',
    };
  }

  const dataMatch = trimmed.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i);
  if (!dataMatch) {
    return {
      valid: false,
      reason: 'Invalid photo format. Please upload a genuine JPEG, PNG, or WEBP photograph from your device.',
    };
  }

  const b64Payload = dataMatch[2];
  if (b64Payload.length < 250) {
    return {
      valid: false,
      reason: 'Uploaded photo is too small or blank. Please upload a clear real-life photograph.',
    };
  }

  const fileCheck = checkImageFilenameNotStock(opts.fileName);
  if (!fileCheck.valid) return fileCheck;

  return { valid: true };
}

export const SUPPORTED_LANGUAGES: readonly Language[] = [
  'en',
  'hi',
  'bn',
  'mr',
  'te',
  'ta',
  'gu',
  'ur',
  'kn',
  'or',
  'ml',
  'pa',
  'as',
  'mai',
  'sat',
  'ks',
  'ne',
  'kok',
  'sd',
  'doi',
  'mni',
  'brx',
  'sa',
  'es',
  'fr',
  'ar',
  'pt',
  'de',
  'it',
  'ru',
  'zh',
  'ja',
  'ko',
  'id',
  'ms',
  'th',
  'vi',
  'tr',
  'sw',
  'fa',
  'pl',
  'nl',
  'uk',
  'fil',
];

export function normalizeLanguageCode(input: unknown): Language {
  const code = String(input ?? '').trim().toLowerCase() as Language;
  return SUPPORTED_LANGUAGES.includes(code) ? code : 'en';
}

export function filterSuccessStories(
  stories: SuccessStory[],
  filters: { crop?: string; region?: string; search?: string },
): SuccessStory[] {
  const cropFilter = String(filters.crop ?? 'All').trim().toLowerCase();
  const regionFilter = String(filters.region ?? 'All').trim().toLowerCase();
  const q = String(filters.search ?? '').trim().toLowerCase();

  return stories.filter((story) => {
    const matchCrop =
      !cropFilter ||
      cropFilter === 'all' ||
      story.crop.toLowerCase() === cropFilter ||
      story.crop.toLowerCase().includes(cropFilter);

    const matchRegion =
      !regionFilter ||
      regionFilter === 'all' ||
      story.region.toLowerCase() === regionFilter ||
      story.state.toLowerCase() === regionFilter;

    const matchSearch =
      !q ||
      story.farmerName.toLowerCase().includes(q) ||
      story.title.toLowerCase().includes(q) ||
      story.crop.toLowerCase().includes(q) ||
      story.district.toLowerCase().includes(q) ||
      story.state.toLowerCase().includes(q) ||
      story.farmingPractice.toLowerCase().includes(q);

    return matchCrop && matchRegion && matchSearch;
  });
}

export function summarizeSuccessMetrics(stories: SuccessStory[]): {
  count: number;
  avgYieldGainPct: number;
  avgIncomeChangePct: number;
  avgWaterSavedPct: number;
  uniqueCrops: string[];
  uniqueRegions: string[];
} {
  if (stories.length === 0) {
    return {
      count: 0,
      avgYieldGainPct: 0,
      avgIncomeChangePct: 0,
      avgWaterSavedPct: 0,
      uniqueCrops: [],
      uniqueRegions: [],
    };
  }

  let totalYieldPct = 0;
  let totalIncomePct = 0;
  let totalWaterPct = 0;
  const cropSet = new Set<string>();
  const regionSet = new Set<string>();

  for (const s of stories) {
    const before = Math.max(0.1, Number(s.yieldBeforeQtlPerAcre) || 0.1);
    const after = Number(s.yieldAfterQtlPerAcre) || before;
    totalYieldPct += ((after - before) / before) * 100;
    totalIncomePct += Number(s.incomeChangePct) || 0;
    totalWaterPct += Number(s.waterSavedPct) || 0;
    if (s.crop) cropSet.add(s.crop);
    if (s.region) regionSet.add(s.region);
  }

  return {
    count: stories.length,
    avgYieldGainPct: Math.round(totalYieldPct / stories.length),
    avgIncomeChangePct: Math.round(totalIncomePct / stories.length),
    avgWaterSavedPct: Math.round(totalWaterPct / stories.length),
    uniqueCrops: Array.from(cropSet).sort(),
    uniqueRegions: Array.from(regionSet).sort(),
  };
}

// =========================================================================
// Form OTP Validation, Normalization & Safe Email HTML Escaping
// =========================================================================

export interface OtpContactValidation {
  valid: boolean;
  channel?: 'email' | 'phone';
  normalized?: string;
  reason?: string;
}

export function validateOtpContact(rawContact: string): OtpContactValidation {
  const trimmed = String(rawContact ?? '').trim();
  if (!trimmed) {
    return { valid: false, reason: 'Please enter a valid email address or mobile number.' };
  }

  if (trimmed.includes('@')) {
    const emailCheck = validateAuthenticEmail(trimmed);
    if (!emailCheck.valid) {
      return { valid: false, reason: emailCheck.reason };
    }
    return {
      valid: true,
      channel: 'email',
      normalized: trimmed.toLowerCase(),
    };
  }

  const digits = trimmed.replace(/[^\d]/g, '');
  // Accept 10-digit Indian mobile numbers (6-9 start) or 10-15 digit E.164 international phone
  const local10 = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (local10.length === 10 && /^[6-9]\d{9}$/.test(local10)) {
    return {
      valid: true,
      channel: 'phone',
      normalized: `+91${local10}`,
    };
  }
  if (digits.length >= 10 && digits.length <= 15 && !/^(\d)\1+$/.test(digits)) {
    return {
      valid: true,
      channel: 'phone',
      normalized: `+${digits}`,
    };
  }

  return {
    valid: false,
    reason: 'Enter a valid real email address (e.g. name@gmail.com) or 10-digit mobile number.',
  };
}

export function validateSixDigitOtpCode(code: string): { valid: boolean; cleaned: string; reason?: string } {
  const cleaned = String(code ?? '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleaned)) {
    return { valid: false, cleaned, reason: 'Please enter the exact 6-digit verification OTP code.' };
  }
  return { valid: true, cleaned };
}

export function maskOtpContact(normalized: string, channel: 'email' | 'phone'): string {
  if (channel === 'email') {
    const [local = '', domain = ''] = normalized.split('@');
    if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
    return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, Math.max(2, local.length - 2)))}@${domain}`;
  }
  if (normalized.length <= 4) return '****';
  return `${normalized.slice(0, 3)}****${normalized.slice(-3)}`;
}

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


