import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeMarketPricePosition,
  calculateEMI,
  calculateFinanceSummary,
  calculateSeedPlan,
  evaluateCropSuitability,
  evaluateCropSurveyPreCheck,
  filterSuccessStories,
  generateTodayRecommendations,
  getCropLifecycleStage,
  normalizeLanguageCode,
  summarizeSuccessMetrics,
  validateAuthenticEmail,
  validateAuthenticIdentity,
  validateAuthenticName,
  validateExpenseInput,
  validateListingInput,
  validateUploadedFarmerPhotoDataUrl,
  validateOtpContact,
  validateSixDigitOtpCode,
  maskOtpContact,
  escapeHtml,
} from './agriLogic';
import { REFERENCE_MANDI_PRICES } from '../data/agriReferenceData';
import type { ExpenseRecord, FarmField, RevenueRecord, SuccessStory } from '../types/agri';

test('calculateFinanceSummary totals expenses, revenue, and profit accurately', () => {
  const expenses: ExpenseRecord[] = [
    { id: '1', userId: 'u1', category: 'Seeds', crop: 'Wheat', amount: 3200, date: '2026-10-15', notes: '' },
    { id: '2', userId: 'u1', category: 'Fertilizers', crop: 'Wheat', amount: 4800, date: '2026-11-01', notes: '' },
    { id: '3', userId: 'u1', category: 'Labour', crop: 'Mustard', amount: 2000, date: '2026-11-05', notes: '' },
  ];
  const revenues: RevenueRecord[] = [
    { id: 'r1', userId: 'u1', crop: 'Wheat', expectedQuantityQuintals: 20, expectedPricePerQuintal: 2275, date: '2027-04-01', status: 'estimated' },
  ];
  const summary = calculateFinanceSummary(expenses, revenues);
  assert.equal(summary.totalExpenses, 10000);
  assert.equal(summary.estimatedRevenue, 45500);
  assert.equal(summary.estimatedProfit, 35500);
  assert.equal(summary.byCategory.Seeds, 3200);
  assert.equal(summary.byCategory.Fertilizers, 4800);
  assert.equal(summary.byCrop.find((c) => c.crop === 'Wheat')?.profit, 37500);
});

test('calculateSeedPlan computes seed kg and cost for given acreage', () => {
  const plan = calculateSeedPlan('Wheat', 2.5);
  assert.equal(plan.recommendedSeedKg, 100);
  assert.equal(plan.estimatedSeedCostInr, 4800);
});

test('calculateEMI computes valid monthly EMI and zero-interest edge case', () => {
  const zeroInterest = calculateEMI(12000, 0, 12);
  assert.equal(zeroInterest.monthlyEmi, 1000);
  assert.equal(zeroInterest.totalInterest, 0);

  const kccLoan = calculateEMI(100000, 7, 12);
  assert.ok(kccLoan.monthlyEmi > 8600 && kccLoan.monthlyEmi < 8700);
  assert.equal(kccLoan.totalPayment, kccLoan.monthlyEmi * 12);
});

test('getCropLifecycleStage tracks progression from Seed to Harvest', () => {
  const sowDate = '2026-10-01';
  assert.equal(getCropLifecycleStage(sowDate, 100, '2026-10-02').stage, 'Seed');
  assert.equal(getCropLifecycleStage(sowDate, 100, '2026-10-10').stage, 'Germination');
  assert.equal(getCropLifecycleStage(sowDate, 100, '2026-11-15').stage, 'Growing crop');
  assert.equal(getCropLifecycleStage(sowDate, 100, '2026-12-08').stage, 'Flowering');
  assert.equal(getCropLifecycleStage(sowDate, 100, '2027-01-12').stage, 'Harvest');
});

test('evaluateCropSuitability ranks season and water-matched crops highest', () => {
  const rabiLowWater = evaluateCropSuitability({
    soilType: 'Sandy Loam',
    ph: 7.1,
    nitrogen: 210,
    phosphorus: 24,
    potassium: 190,
    season: 'Rabi',
    waterAvailability: 'Low',
    landAreaAcres: 2,
    budgetInr: 30000,
  });
  assert.ok(rabiLowWater[0].suitabilityScore >= 80);
  assert.ok(
    rabiLowWater[0].crop.includes('Mustard') || rabiLowWater[0].crop.includes('Chickpea'),
    `Expected Mustard or Chickpea first, got ${rabiLowWater[0].crop}`,
  );
});

test('generateTodayRecommendations adjusts to high rain and wind conditions', () => {
  const fields: FarmField[] = [
    {
      id: 'f1',
      userId: 'u1',
      name: 'North Plot',
      area: 2,
      unit: 'acre',
      soilType: 'Loamy',
      waterSource: 'Tube Well',
      currentCrop: 'Wheat',
      previousCrop: 'Paddy',
      sowingDate: '2026-11-01',
      expectedHarvestDays: 135,
    },
  ];
  const recs = generateTodayRecommendations(
    null,
    fields,
    {
      locationName: 'Karnal, Haryana',
      latitude: 29.68,
      longitude: 76.99,
      current: {
        temperature: 22,
        humidity: 78,
        windSpeed: 19,
        windDirection: 120,
        weatherCode: 61,
        precipitationProb: 75,
        isDay: true,
      },
      sunrise: '06:45',
      sunset: '17:25',
      hourly: [],
      daily: [],
      source: 'Open-Meteo',
      fetchedAt: '2026-11-24T08:00:00Z',
    },
    [],
    [],
  );
  assert.ok(recs.some((r) => r.title.toLowerCase().includes('hold irrigation')));
  assert.ok(recs.some((r) => r.title.toLowerCase().includes('avoid foliar spraying')));
});

test('validators reject invalid empty or non-positive inputs', () => {
  assert.ok(validateExpenseInput({ crop: '', amount: 500, date: '2026-11-24' }) !== null);
  assert.ok(validateExpenseInput({ crop: 'Wheat', amount: 0, date: '2026-11-24' }) !== null);
  assert.equal(validateExpenseInput({ crop: 'Wheat', amount: 500, date: '2026-11-24' }), null);

  assert.ok(validateListingInput({ crop: 'Wheat', quantityQuintals: -2, pricePerQuintal: 2200, location: 'Karnal' }) !== null);
  assert.equal(validateListingInput({ crop: 'Wheat', quantityQuintals: 10, pricePerQuintal: 2200, location: 'Karnal' }), null);
});

test('validateAuthenticIdentity blocks random names and fake/disposable emails', () => {
  assert.equal(validateAuthenticName('asdf').valid, false);
  assert.equal(validateAuthenticName('Test User').valid, false);
  assert.equal(validateAuthenticName('xkcdz pqrst').valid, false);
  assert.equal(validateAuthenticName('Rajesh 123').valid, false);
  assert.equal(validateAuthenticName('aaaa').valid, false);
  assert.equal(validateAuthenticName('OM Prasad').valid, true);
  assert.equal(validateAuthenticName('Harpreet Singh').valid, true);

  assert.equal(validateAuthenticEmail('user@mailinator.com').valid, false);
  assert.equal(validateAuthenticEmail('fake@tempmail.com').valid, false);
  assert.equal(validateAuthenticEmail('test@example.com').valid, false);
  assert.equal(validateAuthenticEmail('o5934492@gmail.com').valid, true);

  assert.equal(validateAuthenticIdentity('asdf', 'farmer@gmail.com').valid, false);
  assert.equal(validateAuthenticIdentity('Sunita Devi', 'sunita.devi@gmail.com').valid, true);
});

test('analyzeMarketPricePosition and evaluateCropSurveyPreCheck detect fair prices vs scam listings', () => {
  const fairPrice = analyzeMarketPricePosition('Wheat', 2380, REFERENCE_MANDI_PRICES);
  assert.equal(fairPrice.band, 'competitive');
  assert.equal(fairPrice.modalPrice, 2340);

  const baitScamPrice = analyzeMarketPricePosition('Wheat', 200, REFERENCE_MANDI_PRICES);
  assert.equal(baitScamPrice.band, 'below-floor');

  const scamCheck = evaluateCropSurveyPreCheck({
    crop: 'Wheat',
    quantityQuintals: 25,
    pricePerQuintal: 200,
    description: 'Urgent sale send UPI advance payment first whatsapp only',
    survey: {
      harvestStatus: 'Ready at Farm / Warehouse',
      moisturePercent: 11,
      inspectionAllowed: false,
      originDistrict: 'Karnal',
    },
    benchmarks: REFERENCE_MANDI_PRICES,
  });
  assert.equal(scamCheck.passed, false);
  assert.equal(scamCheck.riskLevel, 'high');
  assert.ok(scamCheck.flags.length >= 3);

  const legitimateCheck = evaluateCropSurveyPreCheck({
    crop: 'Wheat',
    quantityQuintals: 25,
    pricePerQuintal: 2390,
    description: 'Clean HD-2967 wheat dried to 11.5% moisture stored in gunny bags.',
    survey: {
      harvestStatus: 'Ready at Farm / Warehouse',
      moisturePercent: 11.5,
      inspectionAllowed: true,
      originDistrict: 'Karnal',
    },
    benchmarks: REFERENCE_MANDI_PRICES,
  });
  assert.equal(legitimateCheck.passed, true);
  assert.equal(legitimateCheck.riskLevel, 'low');
});

test('validateUploadedFarmerPhotoDataUrl enforces compulsory photo and blocks Google/website/stock URLs', () => {
  assert.equal(validateUploadedFarmerPhotoDataUrl('', { required: true }).valid, false);
  assert.equal(validateUploadedFarmerPhotoDataUrl(undefined, { required: true }).valid, false);
  assert.equal(
    validateUploadedFarmerPhotoDataUrl('https://images.google.com/imgres?imgurl=farmer.jpg').valid,
    false,
  );
  assert.equal(
    validateUploadedFarmerPhotoDataUrl('https://www.shutterstock.com/image-photo/indian-farmer-123.jpg').valid,
    false,
  );
  assert.equal(
    validateUploadedFarmerPhotoDataUrl('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjwvc3ZnPg==').valid,
    false,
  );
  const validB64 = `data:image/jpeg;base64,${'A'.repeat(400)}`;
  assert.equal(validateUploadedFarmerPhotoDataUrl(validB64).valid, true);
  assert.equal(
    validateUploadedFarmerPhotoDataUrl(validB64, { fileName: 'shutterstock_12345.jpg' }).valid,
    false,
  );
  assert.equal(
    validateUploadedFarmerPhotoDataUrl(validB64, { fileName: 'my_field_selfie.jpg' }).valid,
    true,
  );
});

test('filterSuccessStories and summarizeSuccessMetrics filter by crop/region and average yields accurately', () => {
  const sampleStories: SuccessStory[] = [
    {
      id: 'st-1',
      farmerName: 'Rajesh Kumar',
      farmerPhotoUrl: '/src/assets/images/farmer_portrait_rajesh_1795518660640.jpg',
      crop: 'Wheat',
      region: 'North India',
      state: 'Haryana',
      district: 'Karnal',
      farmSizeAcres: 5,
      title: 'Zero-till wheat boosted grain weight',
      quote: 'Saved two irrigations cleanly.',
      farmingPractice: 'Zero-Till + Soil Test',
      aiToolUsed: 'AI Crop Doctor',
      yieldBeforeQtlPerAcre: 20,
      yieldAfterQtlPerAcre: 25,
      incomeChangePct: 28,
      waterSavedPct: 22,
      year: '2026',
      verifiedSource: 'KVK Karnal Field Log',
      verified: true,
      createdAt: '2026-03-10T00:00:00Z',
    },
    {
      id: 'st-2',
      farmerName: 'Sunita Devi',
      farmerPhotoUrl: '/src/assets/images/farmer_portrait_sunita_1795518661047.jpg',
      crop: 'Cotton',
      region: 'West India',
      state: 'Maharashtra',
      district: 'Nashik',
      farmSizeAcres: 4,
      title: 'Drip fertigation stopped bollworm losses',
      quote: 'Direct market sold 20% above mandi.',
      farmingPractice: 'Drip + IPM',
      aiToolUsed: 'AI Land Adviser',
      yieldBeforeQtlPerAcre: 10,
      yieldAfterQtlPerAcre: 14,
      incomeChangePct: 36,
      waterSavedPct: 38,
      year: '2026',
      verifiedSource: 'Direct Buyer Order Log',
      verified: true,
      createdAt: '2026-04-12T00:00:00Z',
    },
  ];

  const wheatOnly = filterSuccessStories(sampleStories, { crop: 'Wheat', region: 'All' });
  assert.equal(wheatOnly.length, 1);
  assert.equal(wheatOnly[0].id, 'st-1');

  const westOnly = filterSuccessStories(sampleStories, { crop: 'All', region: 'West India' });
  assert.equal(westOnly.length, 1);
  assert.equal(westOnly[0].id, 'st-2');

  const summary = summarizeSuccessMetrics(sampleStories);
  assert.equal(summary.count, 2);
  assert.equal(summary.avgYieldGainPct, 33); // (25% + 40%) / 2 = 32.5 -> 33
  assert.equal(summary.avgIncomeChangePct, 32);
  assert.equal(summary.avgWaterSavedPct, 30);
  assert.deepEqual(summary.uniqueCrops, ['Cotton', 'Wheat']);
  assert.deepEqual(summary.uniqueRegions, ['North India', 'West India']);
});

test('normalizeLanguageCode supports all 44 Indian and worldwide languages and safely falls back to en', () => {
  assert.equal(normalizeLanguageCode('mr'), 'mr');
  assert.equal(normalizeLanguageCode('PA'), 'pa');
  assert.equal(normalizeLanguageCode('kn'), 'kn');
  assert.equal(normalizeLanguageCode('ml'), 'ml');
  assert.equal(normalizeLanguageCode('or'), 'or');
  assert.equal(normalizeLanguageCode('as'), 'as');
  assert.equal(normalizeLanguageCode('mai'), 'mai');
  assert.equal(normalizeLanguageCode('sat'), 'sat');
  assert.equal(normalizeLanguageCode('es'), 'es');
  assert.equal(normalizeLanguageCode('FR'), 'fr');
  assert.equal(normalizeLanguageCode('ar'), 'ar');
  assert.equal(normalizeLanguageCode('ja'), 'ja');
  assert.equal(normalizeLanguageCode('sw'), 'sw');
  assert.equal(normalizeLanguageCode('unknown'), 'en');
  assert.equal(normalizeLanguageCode(undefined), 'en');
});

test('validateOtpContact, validateSixDigitOtpCode, maskOtpContact, and escapeHtml work securely', () => {
  const emailValid = validateOtpContact('om.prasad@gmail.com');
  assert.equal(emailValid.valid, true);
  assert.equal(emailValid.channel, 'email');
  assert.equal(emailValid.normalized, 'om.prasad@gmail.com');

  const fakeEmail = validateOtpContact('scam@mailinator.com');
  assert.equal(fakeEmail.valid, false);

  const phoneValid = validateOtpContact('9876543210');
  assert.equal(phoneValid.valid, true);
  assert.equal(phoneValid.channel, 'phone');
  assert.equal(phoneValid.normalized, '+919876543210');

  assert.equal(validateOtpContact('1111111111').valid, false);

  assert.equal(validateSixDigitOtpCode('482910').valid, true);
  assert.equal(validateSixDigitOtpCode('12ab56').valid, false);

  assert.equal(maskOtpContact('om.prasad@gmail.com', 'email'), 'om*****@gmail.com');
  assert.equal(maskOtpContact('+919876543210', 'phone'), '+91****210');

  assert.equal(
    escapeHtml('<script>alert("xss")</script> & \'test\''),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;',
  );
});


