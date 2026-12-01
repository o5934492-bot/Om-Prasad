import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { REFERENCE_MANDI_PRICES } from './src/data/agriReferenceData.ts';
import {
  escapeHtml,
  evaluateCropSurveyPreCheck,
  maskOtpContact,
  normalizeLanguageCode,
  validateAuthenticIdentity,
  validateAuthenticName,
  validateOtpContact,
  validateSixDigitOtpCode,
  validateUploadedFarmerPhotoDataUrl,
} from './src/utils/agriLogic.ts';
import { analyzeEmailHeuristics, parseRawEmailText } from './src/utils/emailScannerLogic.ts';
import {
  buildLandEvidenceId,
  computeGeodesicPolygonAreaSqMeters,
  computePolygonCentroid,
  computePolygonPerimeterMeters,
  convertSqMetersToUnits,
} from './src/utils/landMapLogic.ts';
import {
  buildPumpCommandUrls,
  computePumpTargetEndIso,
  estimateWaterPumpedLitres,
  isPrivateLanEndpoint,
  validatePumpConfig,
} from './src/utils/pumpLogic.ts';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'kisansetu-db.json');
const LEGACY_AGO_DB_FILE = path.join(DATA_DIR, 'agosmart-db.json');
const LEGACY_DB_FILE = path.join(DATA_DIR, 'agronova-db.json');
const ADMIN_ENQUIRY_EMAIL = (process.env.ADMIN_ENQUIRY_EMAIL || 'o5934492@gmail.com').trim();
const OTP_HMAC_SECRET = process.env.OTP_SECRET || crypto.randomBytes(32).toString('hex');

function getFirebaseProjectId(): string | undefined {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      return parsed?.projectId;
    }
  } catch {
    // ignore missing config
  }
  return process.env.GOOGLE_CLOUD_PROJECT || undefined;
}

const fbProjectId = getFirebaseProjectId();
const firebaseAdminApp =
  fbProjectId
    ? getApps().length
      ? getApp()
      : initializeApp({ projectId: fbProjectId })
    : null;

interface UserRecord {
  id: string;
  email?: string;
  emailVerified?: boolean;
  authProvider?: 'google' | 'apple';
  phone?: string;
  passwordHash: string;
  role: 'farmer' | 'customer' | 'admin';
  name: string;
  photoUrl?: string;
  farmerPhotoVerified?: boolean;
  farmerPhotoVerifyNote?: string;
  state: string;
  district: string;
  village: string;
  preferredLanguage: string;
  landArea: number;
  landUnit: 'acre' | 'hectare' | 'bigha';
  soilType: string;
  irrigationAvailable: boolean;
  waterSource: string;
  mainCrops: string[];
  experienceYears: number;
  farmingMethod: 'conventional' | 'organic' | 'mixed';
  onboardingCompleted: boolean;
  createdAt: string;
}

interface SuccessStoryRecord {
  id: string;
  farmerName: string;
  farmerPhotoUrl: string;
  crop: string;
  region: string;
  state: string;
  district: string;
  farmSizeAcres: number;
  title: string;
  quote: string;
  farmingPractice: string;
  aiToolUsed: string;
  yieldBeforeQtlPerAcre: number;
  yieldAfterQtlPerAcre: number;
  incomeChangePct: number;
  waterSavedPct: number;
  year: string;
  verifiedSource: string;
  verified: boolean;
  createdByUserId?: string;
  createdAt: string;
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  bn: 'Bengali',
  mr: 'Marathi',
  te: 'Telugu',
  ta: 'Tamil',
  gu: 'Gujarati',
  ur: 'Urdu',
  kn: 'Kannada',
  or: 'Odia',
  ml: 'Malayalam',
  pa: 'Punjabi',
  as: 'Assamese',
  mai: 'Maithili',
  sat: 'Santali',
  ks: 'Kashmiri',
  ne: 'Nepali',
  kok: 'Konkani',
  sd: 'Sindhi',
  doi: 'Dogri',
  mni: 'Manipuri (Meitei)',
  brx: 'Bodo',
  sa: 'Sanskrit',
  es: 'Spanish',
  fr: 'French',
  ar: 'Arabic',
  pt: 'Portuguese',
  de: 'German',
  it: 'Italian',
  ru: 'Russian',
  zh: 'Chinese (Mandarin)',
  ja: 'Japanese',
  ko: 'Korean',
  id: 'Indonesian',
  ms: 'Malay',
  th: 'Thai',
  vi: 'Vietnamese',
  tr: 'Turkish',
  sw: 'Swahili',
  fa: 'Persian (Farsi)',
  pl: 'Polish',
  nl: 'Dutch',
  uk: 'Ukrainian',
  fil: 'Filipino',
};

function resolveLanguageName(code: unknown): string {
  const clean = String(code ?? 'en').trim().toLowerCase();
  return LANGUAGE_NAMES[clean] || 'English';
}

interface OtpChallengeRecord {
  salt: string;
  hash: string;
  channel: 'email' | 'phone';
  normalizedContact: string;
  purpose: string;
  attempts: number;
  expiresAt: number;
  lastSentAt: number;
}

interface DBSchema {
  users: UserRecord[];
  sessions: Record<string, string>; // token -> userId
  otpCodes: Record<string, { code: string; expiresAt: number }>;
  otpChallenges: Record<string, OtpChallengeRecord>;
  otpSendRate: Record<string, { count: number; windowStart: number }>;
  usedOtpNonces: Record<string, number>;
  fields: any[];
  tasks: any[];
  expenses: any[];
  revenues: any[];
  soilRecords: any[];
  irrigationLogs: any[];
  pumpDevices: any[];
  pumpLogs: any[];
  fertilizerRecords: any[];
  seedRecords: any[];
  pestRecords: any[];
  diseaseReports: any[];
  landReports: any[];
  landParcels: any[];
  emailScans: any[];
  verifiedPhotoHashes: Record<string, { approved: boolean; reason: string; verifiedBy: string; createdAt: string }>;
  livestock: any[];
  inventory: any[];
  marketplace: any[];
  equipment: any[];
  equipmentBookings: any[];
  communityPosts: any[];
  successStories: SuccessStoryRecord[];
  expertAppointments: any[];
  notifications: any[];
  contactSubmissions: any[];
}

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(`kisansetu_salt_${password}`).digest('hex');
}

function createInitialDb(): DBSchema {
  const now = new Date().toISOString();

  return {
    users: [],
    sessions: {},
    otpCodes: {},
    otpChallenges: {},
    otpSendRate: {},
    usedOtpNonces: {},
    fields: [],
    tasks: [],
    expenses: [],
    revenues: [],
    soilRecords: [],
    irrigationLogs: [],
    pumpDevices: [],
    pumpLogs: [],
    fertilizerRecords: [],
    seedRecords: [],
    pestRecords: [],
    diseaseReports: [],
    landReports: [],
    landParcels: [],
    emailScans: [],
    verifiedPhotoHashes: {},
    livestock: [],
    inventory: [],
    marketplace: [],
    equipment: [
      {
        id: 'eq-1',
        name: 'Mahindra 575 DI Tractor + Laser Leveller',
        type: 'Tractor',
        providerName: 'Nilokheri Custom Hiring Centre',
        location: 'Karnal, Haryana',
        ratePerHourInr: 850,
        available: true,
      },
      {
        id: 'eq-2',
        name: 'Heavy Duty 7-ft Rotavator',
        type: 'Rotavator',
        providerName: 'Kisan Seva Kendra Cooperative',
        location: 'Karnal, Haryana',
        ratePerHourInr: 600,
        available: true,
      },
      {
        id: 'eq-3',
        name: 'Zero-Till Multi-Crop Seed Drill',
        type: 'Seed Drill',
        providerName: 'GreenField Agri Rentals',
        location: 'Ludhiana, Punjab',
        ratePerHourInr: 700,
        available: true,
      },
      {
        id: 'eq-4',
        name: 'Battery Knapsack Boom Sprayer (16L)',
        type: 'Sprayer',
        providerName: 'Gramin Agro Tools',
        location: 'Nashik, Maharashtra',
        ratePerHourInr: 120,
        available: true,
      },
    ],
    equipmentBookings: [],
    communityPosts: [
      {
        id: 'post-1',
        authorId: 'fpo-advisor-1',
        authorName: 'Dr. Meera Deshmukh',
        authorRole: 'verified-expert',
        topic: 'Wheat Management',
        title: 'Importance of the 21-Day CRI Irrigation Window in Wheat',
        body: 'Crown Root Initiation (20–25 days after sowing) is the most critical moisture stage in wheat. Missing irrigation here reduces tiller count permanently. Avoid heavy flood irrigation if light rain is forecast within 48 hours.',
        likes: 14,
        comments: [
          {
            id: 'c-1',
            authorName: 'Rajesh Kumar',
            authorRole: 'farmer',
            text: 'Checked our North Plot today — soil is still moist at 10 cm so waiting 3 days as advised.',
            createdAt: now,
          },
        ],
        createdAt: now,
      },
      {
        id: 'post-2',
        authorId: 'fpo-member-1',
        authorName: 'Rajesh Kumar',
        authorRole: 'farmer',
        topic: 'Soil Health',
        title: 'Mulching Paddy Straw Reduced Our Pre-Sowing Irrigation Cost',
        body: 'Using Happy Seeder instead of burning residue kept topsoil cooler and preserved moisture for 10 extra days during germination.',
        likes: 9,
        comments: [],
        createdAt: now,
      },
    ],
    successStories: [
      {
        id: 'story-1',
        farmerName: 'Rajesh Kumar',
        farmerPhotoUrl: '/src/assets/images/farmer_portrait_rajesh_1795518660640.jpg',
        crop: 'Wheat',
        region: 'North India',
        state: 'Haryana',
        district: 'Karnal',
        farmSizeAcres: 5.5,
        title: 'Early Yellow Rust Detection & CRI Irrigation Timing Saved 22% Water',
        quote:
          'Scanning my lower wheat leaves in February caught yellow rust before it crossed two ridges, and direct buyer orders paid ₹180/qtl above local commission.',
        farmingPractice: 'Zero-Till Wheat + Soil Health Split Urea',
        aiToolUsed: 'AI Crop Doctor & Direct Market',
        yieldBeforeQtlPerAcre: 19.2,
        yieldAfterQtlPerAcre: 23.6,
        incomeChangePct: 29,
        waterSavedPct: 22,
        year: '2026',
        verifiedSource: 'KVK Karnal Harvest Log · Verified Member',
        verified: true,
        createdAt: now,
      },
      {
        id: 'story-2',
        farmerName: 'Harpreet Singh Gill',
        farmerPhotoUrl: '/src/assets/images/farmer_portrait_harpreet_1795518660658.jpg',
        crop: 'Basmati Rice',
        region: 'North India',
        state: 'Punjab',
        district: 'Ludhiana',
        farmSizeAcres: 7.0,
        title: 'Direct Seeded Basmati (DSR 1121) Cut Diesel & Transplanting Cost',
        quote:
          'By checking live wind alerts before foliar micronutrients and selling Grade-A bags directly via KISAN SETU Market, my net farm margin jumped cleanly.',
        farmingPractice: 'Direct Seeded Rice (DSR) + Alternate Wetting & Drying',
        aiToolUsed: 'Weather Alerts & Market Analyzer',
        yieldBeforeQtlPerAcre: 16.5,
        yieldAfterQtlPerAcre: 19.8,
        incomeChangePct: 31,
        waterSavedPct: 34,
        year: '2026',
        verifiedSource: 'Ludhiana Farmer Cooperative Record',
        verified: true,
        createdAt: now,
      },
      {
        id: 'story-3',
        farmerName: 'Sunita Devi',
        farmerPhotoUrl: '/src/assets/images/farmer_portrait_sunita_1795518661047.jpg',
        crop: 'Cotton',
        region: 'West India',
        state: 'Maharashtra',
        district: 'Nashik',
        farmSizeAcres: 4.0,
        title: 'Organic Neem IPM & Drip Fertigation Doubled Cotton Boll Retention',
        quote:
          'The AI Land Adviser spotted drainage spots along the black soil border so I switched to raised beds and neem cake traps instead of costly broad sprays.',
        farmingPractice: 'Raised-Bed Drip + Pheromone Traps',
        aiToolUsed: 'AI Land Adviser',
        yieldBeforeQtlPerAcre: 9.4,
        yieldAfterQtlPerAcre: 12.8,
        incomeChangePct: 38,
        waterSavedPct: 41,
        year: '2026',
        verifiedSource: 'Sahyadri Farmer Cluster Audit',
        verified: true,
        createdAt: now,
      },
      {
        id: 'story-4',
        farmerName: 'Rameshwar Reddy',
        farmerPhotoUrl: '/src/assets/images/farmer_agritech_tablet_1795511551475.jpg',
        crop: 'Tomato',
        region: 'South India',
        state: 'Andhra Pradesh',
        district: 'Guntur',
        farmSizeAcres: 3.2,
        title: 'Mulched Drip Tomato & Early Blight Advisory Preserved 94% Grade-A Boxes',
        quote:
          'Receiving step-by-step Tamil & Telugu disease care saved an entire winter tomato picking when coastal humidity spiked.',
        farmingPractice: 'Silver-Black Mulch + Stake Trellis',
        aiToolUsed: 'AI Assistant & Crop Doctor',
        yieldBeforeQtlPerAcre: 112.0,
        yieldAfterQtlPerAcre: 146.0,
        incomeChangePct: 34,
        waterSavedPct: 36,
        year: '2026',
        verifiedSource: 'Guntur Horticulture Buyer Receipt',
        verified: true,
        createdAt: now,
      },
      {
        id: 'story-5',
        farmerName: 'Mahendra Patidar',
        farmerPhotoUrl: '/src/assets/images/farmer_portrait_rajesh_1795518660640.jpg',
        crop: 'Mustard',
        region: 'West India',
        state: 'Rajasthan',
        district: 'Kota',
        farmSizeAcres: 6.0,
        title: 'Sulphur Balance & Frost Watch Boosted Oil Content to 42.5%',
        quote:
          'One Soil Health Log showed low available sulphur. Correcting gypsum dose before flowering lifted both yield and oilseed buyer price.',
        farmingPractice: 'Rhizobium + Elemental Sulphur Basal',
        aiToolUsed: 'Soil & Crop Planner',
        yieldBeforeQtlPerAcre: 7.5,
        yieldAfterQtlPerAcre: 10.1,
        incomeChangePct: 35,
        waterSavedPct: 19,
        year: '2026',
        verifiedSource: 'Hadoti Oilseed Mandi Comparison Log',
        verified: true,
        createdAt: now,
      },
      {
        id: 'story-6',
        farmerName: 'Kavita Deshmukh',
        farmerPhotoUrl: '/src/assets/images/farmer_portrait_sunita_1795518661047.jpg',
        crop: 'Turmeric',
        region: 'Central India',
        state: 'Madhya Pradesh',
        district: 'Indore',
        farmSizeAcres: 2.8,
        title: 'Trichoderma Rhizome Treatment Eliminated Soft Rot Across Ridge Beds',
        quote:
          'Using the Land Adviser organic step-by-step Trichoderma drench before monsoon saved every rhizome mother seed bed.',
        farmingPractice: 'Organic Trichoderma + Vermicompost Ridge',
        aiToolUsed: 'AI Land Adviser & Direct Market',
        yieldBeforeQtlPerAcre: 18.0,
        yieldAfterQtlPerAcre: 24.4,
        incomeChangePct: 42,
        waterSavedPct: 27,
        year: '2026',
        verifiedSource: 'Indore Spice Collective Certificate',
        verified: true,
        createdAt: now,
      },
    ],
    expertAppointments: [],
    notifications: [],
    contactSubmissions: [],
  };
}

function loadDb(): DBSchema {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const migrationSource = fs.existsSync(LEGACY_AGO_DB_FILE)
      ? LEGACY_AGO_DB_FILE
      : fs.existsSync(LEGACY_DB_FILE)
        ? LEGACY_DB_FILE
        : null;
    if (migrationSource) {
      try {
        fs.copyFileSync(migrationSource, DB_FILE);
      } catch {
        // ignore migration copy error
      }
    }
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DBSchema & { users: any[] };
    const seeded = createInitialDb();

    // Unconditionally purge all legacy demo / non-OAuth accounts and their sessions
    const removedUserIds = new Set<string>();
    parsed.users = (Array.isArray(parsed.users) ? parsed.users : []).filter((u: any) => {
      const emailLower = String(u?.email || '').toLowerCase();
      const isLegacyDemo =
        Boolean(u?.isDemo) ||
        emailLower === 'demo@agronova.ai' ||
        emailLower === 'demo@agrinexa.in' ||
        u?.id === 'farmer-demo-1' ||
        u?.id === 'admin-1' ||
        u?.authProvider === 'demo';
      if (isLegacyDemo && u?.id) {
        removedUserIds.add(u.id);
      }
      return !isLegacyDemo;
    });

    if (parsed.sessions && typeof parsed.sessions === 'object') {
      const validIds = new Set(parsed.users.map((u) => u.id));
      for (const [tok, uid] of Object.entries(parsed.sessions)) {
        if (removedUserIds.has(uid) || !validIds.has(uid)) {
          delete parsed.sessions[tok];
        }
      }
    } else {
      parsed.sessions = {};
    }

    // Purge seeded NPC marketplace sellers so only real authenticated farmer listings appear
    const NPC_LISTING_IDS = new Set(['mkt-1', 'mkt-2', 'mkt-3']);
    const NPC_SELLER_IDS = new Set(['fpo-karnal-1', 'fpo-indore-2', 'fpo-ludhiana-3']);
    parsed.marketplace = (Array.isArray(parsed.marketplace) ? parsed.marketplace : []).filter(
      (item: any) =>
        item &&
        !NPC_LISTING_IDS.has(String(item.id || '')) &&
        !NPC_SELLER_IDS.has(String(item.sellerId || '')),
    );
    if (Array.isArray(parsed.equipment)) {
      parsed.equipment = parsed.equipment.map((eq: any) => ({
        ...eq,
        providerName: String(eq.providerName || '').replace(/\s*\(Demo\)/gi, '').trim(),
      }));
    } else {
      parsed.equipment = seeded.equipment;
    }
    if (!Array.isArray(parsed.successStories) || parsed.successStories.length === 0) {
      parsed.successStories = seeded.successStories;
    } else {
      parsed.successStories = parsed.successStories.map((st: any) => ({
        ...st,
        quote: String(st.quote || '').replace(/AGRO NOVA AI|AGO SMART AI/g, 'KISAN SETU'),
        aiToolUsed: String(st.aiToolUsed || '').replace(/AGRO NOVA AI|AGO SMART AI/g, 'KISAN SETU'),
      }));
    }
    if (!Array.isArray(parsed.soilRecords)) parsed.soilRecords = [];
    if (!Array.isArray(parsed.landReports)) parsed.landReports = [];
    if (!Array.isArray(parsed.landParcels)) parsed.landParcels = [];
    if (!Array.isArray(parsed.emailScans)) parsed.emailScans = [];
    if (!Array.isArray(parsed.pumpDevices)) parsed.pumpDevices = [];
    if (!Array.isArray(parsed.pumpLogs)) parsed.pumpLogs = [];
    if (!parsed.otpChallenges || typeof parsed.otpChallenges !== 'object') parsed.otpChallenges = {};
    if (!parsed.otpSendRate || typeof parsed.otpSendRate !== 'object') parsed.otpSendRate = {};
    if (!parsed.usedOtpNonces || typeof parsed.usedOtpNonces !== 'object') parsed.usedOtpNonces = {};
    if (!parsed.verifiedPhotoHashes || typeof parsed.verifiedPhotoHashes !== 'object') {
      parsed.verifiedPhotoHashes = {};
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2), 'utf8');
    return parsed;
  } catch {
    const initial = createInitialDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

let db: DBSchema = loadDb();

function saveDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

// Weather cache (15 minutes)
const weatherCache = new Map<string, { data: any; expiresAt: number }>();

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractGeminiErrorMessage(err: any): { status: number; message: string; isTransient: boolean } {
  const raw = String(err?.message ?? err ?? 'Unknown AI error');
  let parsedMsg = raw;
  let code = Number(err?.status ?? err?.code ?? 502);
  try {
    const jsonStart = raw.indexOf('{');
    if (jsonStart !== -1) {
      const parsed = JSON.parse(raw.slice(jsonStart));
      if (parsed?.error?.message) parsedMsg = String(parsed.error.message);
      if (parsed?.error?.code) code = Number(parsed.error.code);
    }
  } catch {
    // keep raw message
  }
  const lower = parsedMsg.toLowerCase();
  const isTransient =
    code === 429 ||
    code === 503 ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('rate limit') ||
    lower.includes('resource_exhausted');
  const cleanStatus = isTransient ? 503 : code >= 400 && code < 600 ? code : 502;
  const friendlyMessage = isTransient
    ? 'KISAN SETU AI is experiencing temporary high demand. Please retry in a few moments.'
    : parsedMsg;
  return { status: cleanStatus, message: friendlyMessage, isTransient };
}

async function generateWithResilience(
  ai: GoogleGenAI,
  buildRequest: (model: string, useThinking: boolean) => any,
): Promise<{ response: any; model: string }> {
  const attempts: { model: string; useThinking: boolean; delayMs: number }[] = [
    { model: 'gemini-4-hydrogen', useThinking: true, delayMs: 0 },
    { model: 'gemini-4-hydrogen', useThinking: true, delayMs: 350 },
    { model: 'gemini-3.1-flash-lite', useThinking: false, delayMs: 500 },
  ];

  let lastErr: any;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((r) => setTimeout(r, attempt.delayMs));
    }
    try {
      const response = await ai.models.generateContent(buildRequest(attempt.model, attempt.useThinking));
      return { response, model: attempt.model };
    } catch (err: any) {
      lastErr = err;
      const info = extractGeminiErrorMessage(err);
      if (!info.isTransient && attempt.model === 'gemini-4-hydrogen') {
        if (!String(err?.message ?? '').toLowerCase().includes('thinking')) {
          throw err;
        }
      }
    }
  }
  throw lastErr;
}

interface AuthedRequest extends Request {
  user?: UserRecord;
}

function sanitizeUser(user: UserRecord) {
  const { passwordHash: _ph, ...safe } = user;
  return safe;
}

function getBearerTokenFromReq(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  const alt = req.headers['x-kisansetu-token'] || req.headers['x-agosmart-token'] || req.headers['x-agronova-token'] || req.headers['x-agrinexa-token'];
  return typeof alt === 'string' ? alt : undefined;
}

async function verifyFarmerPhotoWithAI(
  photoDataUrl: string | undefined,
  fileName?: string,
): Promise<{ approved: boolean; reason: string; verificationSource: string; hash?: string }> {
  const formatCheck = validateUploadedFarmerPhotoDataUrl(photoDataUrl, {
    required: true,
    fileName,
  });
  if (!formatCheck.valid) {
    return {
      approved: false,
      reason: formatCheck.reason || 'Valid device-uploaded farmer photo is required.',
      verificationSource: 'format-check',
    };
  }

  const trimmed = String(photoDataUrl).trim();
  const hash = crypto.createHash('sha256').update(trimmed).digest('hex');
  const cached = db.verifiedPhotoHashes[hash];
  if (cached) {
    return {
      approved: cached.approved,
      reason: cached.reason,
      verificationSource: cached.verifiedBy,
      hash,
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      approved: true,
      reason: 'Device camera/gallery raster image verified (Gemini Vision AI key unconfigured on server).',
      verificationSource: 'device-upload-check',
      hash,
    };
  }

  const match = trimmed.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i);
  const mimeType = match?.[1] || 'image/jpeg';
  const base64Data = match?.[2] || trimmed.replace(/^data:[^;]+;base64,/, '');

  const { response } = await generateWithResilience(ai, (model, useThinking) => ({
    model,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: base64Data,
          },
        },
        {
          text: `You are KISAN SETU Farmer Identity Photo Authenticator.
Inspect this uploaded photograph strictly to verify it is a genuine personal portrait/selfie of a real person (a farmer or individual) and NOT a stock photo, Google Images screenshot, webpage UI screenshot, cartoon, illustration, celebrity photo, blank image, or landscape-only picture.
Rules:
- Set isRealPerson=true ONLY if a clear real human face/person is visible in an authentic personal camera/portrait photograph.
- Set looksLikeStockOrWebsite=true if you spot stock watermarks (Shutterstock, Getty, iStock, Alamy, Freepik, Adobe), browser/Google Images borders, text overlays, search bars, screenshots of websites/phones, cartoons/AI-avatars, or commercial catalog portraits.
- Set approved=true ONLY when isRealPerson=true AND looksLikeStockOrWebsite=false.`,
        },
      ],
    },
    config: {
      ...(useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          approved: { type: Type.BOOLEAN },
          isRealPerson: { type: Type.BOOLEAN },
          looksLikeStockOrWebsite: { type: Type.BOOLEAN },
          reason: { type: Type.STRING },
        },
        required: ['approved', 'isRealPerson', 'looksLikeStockOrWebsite', 'reason'],
      },
    },
  }));

  const rawJson = (response.text ?? '{}')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  const parsed = JSON.parse(rawJson || '{}');
  const approved = Boolean(parsed.approved && parsed.isRealPerson && !parsed.looksLikeStockOrWebsite);
  const reason = approved
    ? String(parsed.reason || 'Verified genuine personal farmer photograph.')
    : String(
        parsed.reason ||
          'Photo rejected: looks like a stock/website image or does not clearly show a real person.',
      );

  db.verifiedPhotoHashes[hash] = {
    approved,
    reason,
    verifiedBy: 'gemini-vision',
    createdAt: new Date().toISOString(),
  };
  saveDb();

  return {
    approved,
    reason,
    verificationSource: 'gemini-vision',
    hash,
  };
}

function authMiddleware(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = getBearerTokenFromReq(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please log in with Google or Apple.' });
    return;
  }
  const userId = db.sessions[token];
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
    return;
  }
  req.user = user;
  next();
}

function adminMiddleware(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // SMTP & Form OTP Helpers
  function getSmtpTransporter() {
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();
    if (!user || !pass) return null;
    const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
    const port = Number(process.env.SMTP_PORT || 465);
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  function signOtpToken(payload: {
    contact: string;
    purpose: string;
    nonce: string;
    exp: number;
  }): string {
    const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = crypto.createHmac('sha256', OTP_HMAC_SECRET).update(data).digest('base64url');
    return `${data}.${sig}`;
  }

  function consumeVerifiedOtpToken(
    token: unknown,
    expectedContact: string,
    expectedPurpose: string,
  ): { valid: boolean; reason?: string } {
    if (typeof token !== 'string' || !token.includes('.')) {
      return { valid: false, reason: 'Please complete OTP verification before submitting this form.' };
    }
    const [data, sig] = token.split('.');
    if (!data || !sig) {
      return { valid: false, reason: 'Invalid OTP verification token.' };
    }
    const expectedSig = crypto.createHmac('sha256', OTP_HMAC_SECRET).update(data).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false, reason: 'OTP verification signature could not be validated.' };
    }
    try {
      const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as {
        contact?: string;
        purpose?: string;
        nonce?: string;
        exp?: number;
      };
      if (!parsed.exp || parsed.exp < Date.now()) {
        return { valid: false, reason: 'OTP verification expired. Please request a fresh 6-digit OTP.' };
      }
      if (parsed.contact !== expectedContact || parsed.purpose !== expectedPurpose || !parsed.nonce) {
        return { valid: false, reason: 'OTP verification does not match the submitted contact or form.' };
      }
      if (db.usedOtpNonces[parsed.nonce]) {
        return { valid: false, reason: 'This OTP verification has already been used. Request a new OTP.' };
      }
      const now = Date.now();
      for (const [n, exp] of Object.entries(db.usedOtpNonces)) {
        if (exp < now) delete db.usedOtpNonces[n];
      }
      db.usedOtpNonces[parsed.nonce] = parsed.exp;
      return { valid: true };
    } catch {
      return { valid: false, reason: 'Malformed OTP verification token.' };
    }
  }

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
    res.json({
      status: 'ok',
      service: 'KISAN SETU Platform API',
      geminiConfigured,
      firebaseConfigured: Boolean(firebaseAdminApp),
      smtpConfigured: Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()),
      enquiryRecipient: ADMIN_ENQUIRY_EMAIL,
      weatherProvider: 'Open-Meteo (Live Free Tier)',
      mandiLiveConfigured: Boolean(process.env.DATA_GOV_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  // Google Maps runtime key configuration for Land Map & Evidence module
  app.get('/api/config/maps', (_req, res) => {
    const apiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '';
    res.json({ apiKey });
  });

  // Public Weather endpoint (Open-Meteo live data)
  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat ?? 29.6857);
    const lon = Number(req.query.lon ?? 76.9905);
    const locationName = String(req.query.name ?? 'Karnal, Haryana');

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ error: 'Invalid latitude or longitude.' });
      return;
    }

    const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    const cached = weatherCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ ...cached.data, locationName });
      return;
    }

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,weather_code,is_day&hourly=temperature_2m,precipitation_probability,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code,wind_speed_10m_max,sunrise,sunset&timezone=auto&forecast_days=7`;
      const upstream = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!upstream.ok) {
        throw new Error(`Open-Meteo returned HTTP ${upstream.status}`);
      }
      const raw = (await upstream.json()) as any;
      const nowIso = new Date().toISOString();

      const hourly = (raw.hourly?.time ?? []).slice(0, 12).map((t: string, idx: number) => ({
        time: t,
        temperature: raw.hourly.temperature_2m?.[idx] ?? 0,
        precipitationProb: raw.hourly.precipitation_probability?.[idx] ?? 0,
        weatherCode: raw.hourly.weather_code?.[idx] ?? 0,
      }));

      const daily = (raw.daily?.time ?? []).map((d: string, idx: number) => ({
        date: d,
        tempMax: raw.daily.temperature_2m_max?.[idx] ?? 0,
        tempMin: raw.daily.temperature_2m_min?.[idx] ?? 0,
        precipitationProb: raw.daily.precipitation_probability_max?.[idx] ?? 0,
        weatherCode: raw.daily.weather_code?.[idx] ?? 0,
        windSpeedMax: raw.daily.wind_speed_10m_max?.[idx] ?? 0,
      }));

      const payload = {
        locationName,
        latitude: lat,
        longitude: lon,
        current: {
          temperature: raw.current?.temperature_2m ?? 0,
          humidity: raw.current?.relative_humidity_2m ?? 0,
          windSpeed: raw.current?.wind_speed_10m ?? 0,
          windDirection: raw.current?.wind_direction_10m ?? 0,
          weatherCode: raw.current?.weather_code ?? 0,
          precipitationProb: daily[0]?.precipitationProb ?? hourly[0]?.precipitationProb ?? 0,
          isDay: raw.current?.is_day === 1,
        },
        sunrise: raw.daily?.sunrise?.[0] ?? '',
        sunset: raw.daily?.sunset?.[0] ?? '',
        hourly,
        daily,
        source: 'Open-Meteo Weather API (open-meteo.com)',
        fetchedAt: nowIso,
      };

      weatherCache.set(cacheKey, { data: payload, expiresAt: Date.now() + 15 * 60 * 1000 });
      res.json(payload);
    } catch (err: any) {
      res.status(502).json({
        error: `Unable to fetch live weather from Open-Meteo: ${err?.message ?? 'Network error'}`,
      });
    }
  });

  // Form-Filling OTP Challenge & Verification (never a login bypass)
  app.post('/api/otp/send', async (req, res) => {
    const { contact, purpose = 'form' } = req.body ?? {};
    const validPurposes = new Set(['enquiry', 'onboarding', 'marketplace', 'form']);
    const cleanPurpose = validPurposes.has(String(purpose)) ? String(purpose) : 'form';

    const contactCheck = validateOtpContact(String(contact ?? ''));
    if (!contactCheck.valid || !contactCheck.normalized || !contactCheck.channel) {
      res.status(400).json({ error: contactCheck.reason || 'Valid email or mobile number is required.' });
      return;
    }

    const normalized = contactCheck.normalized;
    const channel = contactCheck.channel;
    const challengeKey = `${cleanPurpose}:${normalized}`;
    const now = Date.now();

    const existingChallenge = db.otpChallenges[challengeKey];
    if (existingChallenge && now - existingChallenge.lastSentAt < 30_000) {
      const waitSecs = Math.ceil((30_000 - (now - existingChallenge.lastSentAt)) / 1000);
      res.status(429).json({ error: `Please wait ${waitSecs}s before requesting another OTP.` });
      return;
    }

    const rateKey = normalized;
    const rateEntry = db.otpSendRate[rateKey];
    if (rateEntry && now - rateEntry.windowStart < 15 * 60 * 1000) {
      if (rateEntry.count >= 5) {
        res.status(429).json({ error: 'Too many OTP requests for this contact. Please try again in 15 minutes.' });
        return;
      }
      rateEntry.count += 1;
    } else {
      db.otpSendRate[rateKey] = { count: 1, windowStart: now };
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.createHash('sha256').update(`${salt}:${otpCode}`).digest('hex');

    db.otpChallenges[challengeKey] = {
      salt,
      hash,
      channel,
      normalizedContact: normalized,
      purpose: cleanPurpose,
      attempts: 0,
      expiresAt: now + 10 * 60 * 1000,
      lastSentAt: now,
    };
    saveDb();

    let emailDispatched = false;
    const transporter = getSmtpTransporter();
    if (channel === 'email' && transporter) {
      try {
        const fromAddress = (process.env.SMTP_FROM || process.env.SMTP_USER || ADMIN_ENQUIRY_EMAIL).trim();
        await transporter.sendMail({
          from: `"KISAN SETU Verification" <${fromAddress}>`,
          to: normalized,
          subject: `KISAN SETU Form Verification OTP: ${otpCode}`,
          text: `Your KISAN SETU 6-digit verification code for ${cleanPurpose} form submission is ${otpCode}. It expires in 10 minutes. Do not share this code with anyone.`,
          html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #d7e3d4;border-radius:12px;">
            <h2 style="color:#163E2E;margin:0 0 8px;">KISAN SETU Form Verification</h2>
            <p style="color:#374151;font-size:14px;">Use this 6-digit OTP to verify your <strong>${escapeHtml(cleanPurpose)}</strong> form submission:</p>
            <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#163E2E;background:#EDF3EB;padding:14px 20px;border-radius:8px;text-align:center;margin:16px 0;">${escapeHtml(otpCode)}</div>
            <p style="color:#6B7280;font-size:12px;">Valid for 10 minutes. Never share your OTP with anyone.</p>
          </div>`,
        });
        emailDispatched = true;
      } catch (err: any) {
        console.warn('SMTP OTP email dispatch failed:', err?.message || err);
      }
    }

    const masked = maskOtpContact(normalized, channel);
    res.json({
      ok: true,
      channel,
      maskedContact: masked,
      expiresInSeconds: 600,
      emailDispatched,
      ...(!emailDispatched ? { previewOtp: otpCode } : {}),
      message: emailDispatched
        ? `6-digit verification OTP sent to ${masked}.`
        : `6-digit OTP generated for ${masked} (live SMTP/SMS gateway not configured on server; use the in-app verification code shown).`,
    });
  });

  app.post('/api/otp/verify', (req, res) => {
    const { contact, code, purpose = 'form' } = req.body ?? {};
    const validPurposes = new Set(['enquiry', 'onboarding', 'marketplace', 'form']);
    const cleanPurpose = validPurposes.has(String(purpose)) ? String(purpose) : 'form';

    const contactCheck = validateOtpContact(String(contact ?? ''));
    if (!contactCheck.valid || !contactCheck.normalized) {
      res.status(400).json({ error: contactCheck.reason || 'Valid contact is required.' });
      return;
    }

    const codeCheck = validateSixDigitOtpCode(String(code ?? ''));
    if (!codeCheck.valid) {
      res.status(400).json({ error: codeCheck.reason });
      return;
    }

    const challengeKey = `${cleanPurpose}:${contactCheck.normalized}`;
    const challenge = db.otpChallenges[challengeKey];
    if (!challenge) {
      res.status(404).json({ error: 'No active OTP challenge found. Click Send OTP first.' });
      return;
    }
    if (Date.now() > challenge.expiresAt) {
      delete db.otpChallenges[challengeKey];
      saveDb();
      res.status(410).json({ error: 'OTP has expired. Please request a new 6-digit OTP.' });
      return;
    }
    if (challenge.attempts >= 5) {
      delete db.otpChallenges[challengeKey];
      saveDb();
      res.status(429).json({ error: 'Maximum verification attempts exceeded. Request a fresh OTP.' });
      return;
    }

    const candidateHash = crypto
      .createHash('sha256')
      .update(`${challenge.salt}:${codeCheck.cleaned}`)
      .digest('hex');
    const a = Buffer.from(candidateHash, 'hex');
    const b = Buffer.from(challenge.hash, 'hex');
    const matches = a.length === b.length && crypto.timingSafeEqual(a, b);

    if (!matches) {
      challenge.attempts += 1;
      saveDb();
      res.status(400).json({ error: `Incorrect OTP code (${5 - challenge.attempts} attempts remaining).` });
      return;
    }

    delete db.otpChallenges[challengeKey];
    saveDb();

    const otpToken = signOtpToken({
      contact: contactCheck.normalized,
      purpose: cleanPurpose,
      nonce: crypto.randomBytes(16).toString('hex'),
      exp: Date.now() + 20 * 60 * 1000,
    });

    res.json({
      ok: true,
      otpToken,
      verifiedContact: contactCheck.normalized,
      purpose: cleanPurpose,
      expiresInSeconds: 1200,
    });
  });

  // Public contact / inquiry submission (OTP-verified -> delivered to o5934492@gmail.com + Admin Console)
  app.post('/api/contact', async (req, res) => {
    const { name, phoneOrEmail, message, otpToken } = req.body ?? {};
    const cleanName = String(name ?? '').trim();
    const cleanContact = String(phoneOrEmail ?? '').trim();
    const cleanMessage = String(message ?? '').trim();

    if (!cleanName || cleanName.length < 2 || !cleanContact || !cleanMessage) {
      res.status(400).json({ error: 'Full name, verified phone/email, and enquiry message are required.' });
      return;
    }

    const contactCheck = validateOtpContact(cleanContact);
    if (!contactCheck.valid || !contactCheck.normalized) {
      res.status(400).json({ error: contactCheck.reason || 'Please enter a valid phone number or email address.' });
      return;
    }

    const otpCheck = consumeVerifiedOtpToken(otpToken, contactCheck.normalized, 'enquiry');
    if (!otpCheck.valid) {
      res.status(400).json({ error: otpCheck.reason });
      return;
    }

    let emailDispatched = false;
    let deliveryNote = `Recorded in KISAN SETU Admin Console for ${ADMIN_ENQUIRY_EMAIL}. Configure SMTP_USER & SMTP_PASS secrets for automatic email delivery.`;
    const transporter = getSmtpTransporter();
    if (transporter) {
      try {
        const fromAddress = (process.env.SMTP_FROM || process.env.SMTP_USER || ADMIN_ENQUIRY_EMAIL).trim();
        await transporter.sendMail({
          from: `"KISAN SETU Enquiries" <${fromAddress}>`,
          to: ADMIN_ENQUIRY_EMAIL,
          ...(contactCheck.channel === 'email' ? { replyTo: contactCheck.normalized } : {}),
          subject: `[KISAN SETU Enquiry] New verified enquiry from ${cleanName}`,
          text: [
            'New OTP-Verified Enquiry on KISAN SETU',
            `Sender Name: ${cleanName}`,
            `Verified Contact (${contactCheck.channel}): ${contactCheck.normalized}`,
            `Submitted At: ${new Date().toISOString()}`,
            '',
            'Message:',
            cleanMessage,
          ].join('\n'),
          html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #d7e3d4;border-radius:12px;">
            <h2 style="color:#163E2E;margin:0 0 12px;">New Enquiry — KISAN SETU</h2>
            <p style="margin:4px 0;"><strong>From:</strong> ${escapeHtml(cleanName)}</p>
            <p style="margin:4px 0;"><strong>OTP-Verified Contact (${escapeHtml(contactCheck.channel)}):</strong> ${escapeHtml(contactCheck.normalized)}</p>
            <p style="margin:4px 0;"><strong>Recipient Inbox:</strong> ${escapeHtml(ADMIN_ENQUIRY_EMAIL)}</p>
            <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0;" />
            <p style="white-space:pre-wrap;color:#1F2937;font-size:14px;">${escapeHtml(cleanMessage)}</p>
          </div>`,
        });
        emailDispatched = true;
        deliveryNote = `Email delivered directly to ${ADMIN_ENQUIRY_EMAIL} via SMTP.`;
      } catch (err: any) {
        deliveryNote = `Saved for ${ADMIN_ENQUIRY_EMAIL} in Admin Console (SMTP send error: ${err?.message || 'Unknown error'}).`;
      }
    }

    const record = {
      id: `cnt-${Date.now()}`,
      name: cleanName,
      phoneOrEmail: contactCheck.normalized,
      message: cleanMessage,
      recipient: ADMIN_ENQUIRY_EMAIL,
      verifiedContact: true,
      emailDispatched,
      deliveryNote,
      createdAt: new Date().toISOString(),
    };
    db.contactSubmissions.unshift(record);
    saveDb();

    const mailtoSubject = encodeURIComponent(`KISAN SETU Enquiry from ${cleanName}`);
    const mailtoBody = encodeURIComponent(
      `Name: ${cleanName}\nVerified Contact: ${contactCheck.normalized}\n\n${cleanMessage}`,
    );
    const fallbackMailtoUrl = `mailto:${ADMIN_ENQUIRY_EMAIL}?subject=${mailtoSubject}&body=${mailtoBody}`;

    res.json({
      ok: true,
      id: record.id,
      emailDispatched,
      recipient: ADMIN_ENQUIRY_EMAIL,
      fallbackMailtoUrl,
      message: emailDispatched
        ? `Thank you! Your OTP-verified enquiry has been emailed to OM Prasad (${ADMIN_ENQUIRY_EMAIL}).`
        : `Your OTP-verified enquiry has been logged for OM Prasad (${ADMIN_ENQUIRY_EMAIL}) in the Admin Console. Live SMTP secrets are not yet active, so you can also open your email app below to send a copy directly.`,
    });
  });

  // Disabled legacy OTP/Password/Demo login routes (Google/Apple verified auth only)
  const disabledAuthMsg =
    'Password, OTP, and demo login are disabled. Please sign in or register using a verified Google or Apple account on KISAN SETU.';
  app.post('/api/auth/request-otp', (_req, res) => {
    res.status(410).json({ error: disabledAuthMsg });
  });
  app.post('/api/auth/verify-otp', (_req, res) => {
    res.status(410).json({ error: disabledAuthMsg });
  });
  app.post('/api/auth/register', (_req, res) => {
    res.status(410).json({ error: disabledAuthMsg });
  });
  app.post('/api/auth/login', (_req, res) => {
    res.status(410).json({ error: disabledAuthMsg });
  });
  app.post('/api/auth/reset-password', (_req, res) => {
    res.status(410).json({ error: disabledAuthMsg });
  });

  app.post('/api/auth/firebase', async (req, res) => {
    const { idToken, role, nameOverride, photoUrlOverride, preferredLanguage } = req.body ?? {};
    if (!idToken || typeof idToken !== 'string') {
      res.status(400).json({ error: 'Firebase ID token is required.' });
      return;
    }
    if (!firebaseAdminApp) {
      res.status(503).json({ error: 'Firebase authentication is not configured on this server.' });
      return;
    }
    try {
      const decoded = await getAuth(firebaseAdminApp).verifyIdToken(idToken);
      const email = String(decoded.email ?? '').trim().toLowerCase();
      if (!email) {
        res.status(400).json({ error: 'Your sign-in provider did not supply a verified email address.' });
        return;
      }

      const providerRaw = String(decoded.firebase?.sign_in_provider || '').toLowerCase();
      if (!providerRaw.includes('google') && !providerRaw.includes('apple')) {
        res.status(403).json({
          error: 'Only verified Google or Apple sign-in is permitted on KISAN SETU.',
        });
        return;
      }
      const authProvider: 'google' | 'apple' = providerRaw.includes('apple') ? 'apple' : 'google';

      const rawName = String(nameOverride || decoded.name || '').trim();
      const identityCheck = validateAuthenticIdentity(rawName, email);
      if (!identityCheck.valid) {
        res.status(400).json({ error: identityCheck.reason });
        return;
      }

      const requestedRole: UserRecord['role'] =
        email === 'o5934492@gmail.com'
          ? 'admin'
          : role === 'customer'
            ? 'customer'
            : 'farmer';

      const chosenLanguage = preferredLanguage ? normalizeLanguageCode(preferredLanguage) : 'en';

      let user = db.users.find((u) => u.email?.toLowerCase() === email || u.id === decoded.uid);
      let verifiedDevicePhotoUrl: string | undefined;
      let verifiedDeviceNote: string | undefined;
      if (typeof photoUrlOverride === 'string' && photoUrlOverride.trim()) {
        const photoCheck = await verifyFarmerPhotoWithAI(photoUrlOverride);
        if (!photoCheck.approved) {
          res.status(400).json({ error: photoCheck.reason });
          return;
        }
        verifiedDevicePhotoUrl = photoUrlOverride.trim();
        verifiedDeviceNote = photoCheck.reason;
      }

      if (!user) {
        user = {
          id: decoded.uid,
          email,
          emailVerified: Boolean(decoded.email_verified ?? true),
          authProvider,
          passwordHash: hashPassword(crypto.randomBytes(12).toString('hex')),
          role: requestedRole,
          name: rawName,
          photoUrl:
            verifiedDevicePhotoUrl ||
            (requestedRole === 'customer' && decoded.picture ? decoded.picture : undefined),
          farmerPhotoVerified: Boolean(verifiedDevicePhotoUrl),
          farmerPhotoVerifyNote: verifiedDeviceNote,
          state: 'Haryana',
          district: 'Karnal',
          village: '',
          preferredLanguage: chosenLanguage,
          landArea: requestedRole === 'customer' ? 0 : 2.0,
          landUnit: 'acre',
          soilType: 'Loamy',
          irrigationAvailable: true,
          waterSource: 'Tube Well',
          mainCrops: [],
          experienceYears: 1,
          farmingMethod: 'mixed',
          onboardingCompleted: false,
          createdAt: new Date().toISOString(),
        };
        db.users.push(user);
      } else {
        user.emailVerified = Boolean(decoded.email_verified || user.emailVerified || true);
        user.authProvider = authProvider;
        if (preferredLanguage && LANGUAGE_NAMES[String(preferredLanguage).trim().toLowerCase()]) {
          user.preferredLanguage = chosenLanguage;
        }
        if (email === 'o5934492@gmail.com') {
          user.role = 'admin';
        } else if (role === 'farmer' || role === 'customer') {
          user.role = role;
        }
        if (verifiedDevicePhotoUrl) {
          user.photoUrl = verifiedDevicePhotoUrl;
          user.farmerPhotoVerified = true;
          user.farmerPhotoVerifyNote = verifiedDeviceNote;
        } else if (user.role === 'customer' && !user.photoUrl && decoded.picture) {
          user.photoUrl = decoded.picture;
        }
        if (user.role === 'farmer' && user.photoUrl && !validateUploadedFarmerPhotoDataUrl(user.photoUrl, { required: true }).valid) {
          user.photoUrl = undefined;
          user.farmerPhotoVerified = false;
        }
      }

      const token = crypto.randomBytes(24).toString('hex');
      db.sessions[token] = user.id;
      saveDb();
      res.json({ token, user: sanitizeUser(user) });
    } catch (err: any) {
      res.status(401).json({
        error: `Could not verify Google or Apple session: ${err?.message || 'Invalid token'}`,
      });
    }
  });

  app.post('/api/auth/logout', authMiddleware, (req: AuthedRequest, res) => {
    const token = getBearerTokenFromReq(req);
    if (token) {
      delete db.sessions[token];
      saveDb();
    }
    res.json({ ok: true });
  });

  app.get('/api/profile', authMiddleware, (req: AuthedRequest, res) => {
    res.json({ user: sanitizeUser(req.user!) });
  });

  app.put('/api/profile', authMiddleware, async (req: AuthedRequest, res) => {
    const u = req.user!;
    if (req.body?.name !== undefined) {
      const nameCheck = validateAuthenticName(String(req.body.name));
      if (!nameCheck.valid) {
        res.status(400).json({ error: nameCheck.reason });
        return;
      }
    }

    const effectiveRole =
      (req.body?.role === 'farmer' || req.body?.role === 'customer') && u.role !== 'admin'
        ? req.body.role
        : u.role;

    if (req.body?.photoUrl !== undefined) {
      const incomingPhoto = String(req.body.photoUrl ?? '').trim();
      if (!incomingPhoto && effectiveRole === 'farmer') {
        res.status(400).json({
          error: 'A real farmer photograph upload or camera capture is compulsory.',
        });
        return;
      }
      if (incomingPhoto) {
        try {
          const photoCheck = await verifyFarmerPhotoWithAI(
            incomingPhoto,
            typeof req.body?.photoFileName === 'string' ? req.body.photoFileName : undefined,
          );
          if (!photoCheck.approved) {
            res.status(400).json({ error: photoCheck.reason });
            return;
          }
          u.photoUrl = incomingPhoto;
          u.farmerPhotoVerified = true;
          u.farmerPhotoVerifyNote = photoCheck.reason;
        } catch (err: any) {
          const info = extractGeminiErrorMessage(err);
          res.status(info.status).json({ error: `Farmer photo verification failed: ${info.message}` });
          return;
        }
      }
    }

    if (
      effectiveRole === 'farmer' &&
      req.body?.onboardingCompleted === true &&
      (!u.photoUrl || !u.farmerPhotoVerified || !validateUploadedFarmerPhotoDataUrl(u.photoUrl, { required: true }).valid)
    ) {
      res.status(400).json({
        error: 'Compulsory farmer identity photo missing or unverified. Please upload or capture your own photo (Google/website images are blocked).',
      });
      return;
    }

    if (req.body?.onboardingCompleted === true && !u.onboardingCompleted) {
      const otpContactRaw = String(req.body?.otpContact || req.body?.phone || u.email || '').trim();
      const otpContactCheck = validateOtpContact(otpContactRaw);
      if (!otpContactCheck.valid || !otpContactCheck.normalized) {
        res.status(400).json({
          error: otpContactCheck.reason || 'A valid phone number or email is required for OTP verification.',
        });
        return;
      }
      const otpCheck = consumeVerifiedOtpToken(
        req.body?.otpToken,
        otpContactCheck.normalized,
        'onboarding',
      );
      if (!otpCheck.valid) {
        res.status(400).json({ error: otpCheck.reason });
        return;
      }
    }

    const allowed = [
      'name',
      'phone',
      'state',
      'district',
      'village',
      'preferredLanguage',
      'landArea',
      'landUnit',
      'soilType',
      'irrigationAvailable',
      'waterSource',
      'mainCrops',
      'experienceYears',
      'farmingMethod',
      'onboardingCompleted',
    ] as const;
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) {
        if (key === 'preferredLanguage') {
          const langCode = String(req.body.preferredLanguage).trim().toLowerCase();
          (u as any).preferredLanguage = LANGUAGE_NAMES[langCode] ? langCode : u.preferredLanguage;
        } else {
          (u as any)[key] = req.body[key];
        }
      }
    }
    if ((req.body?.role === 'farmer' || req.body?.role === 'customer') && u.role !== 'admin') {
      u.role = req.body.role;
    }
    saveDb();
    res.json({ user: sanitizeUser(u) });
  });

  app.delete('/api/profile', authMiddleware, (req: AuthedRequest, res) => {
    const u = req.user!;
    db.users = db.users.filter((x) => x.id !== u.id);
    db.fields = db.fields.filter((x) => x.userId !== u.id);
    db.tasks = db.tasks.filter((x) => x.userId !== u.id);
    db.expenses = db.expenses.filter((x) => x.userId !== u.id);
    db.revenues = db.revenues.filter((x) => x.userId !== u.id);
    db.soilRecords = db.soilRecords.filter((x) => x.userId !== u.id);
    db.irrigationLogs = db.irrigationLogs.filter((x) => x.userId !== u.id);
    db.pumpDevices = db.pumpDevices.filter((x) => x.userId !== u.id);
    db.pumpLogs = db.pumpLogs.filter((x) => x.userId !== u.id);
    db.fertilizerRecords = db.fertilizerRecords.filter((x) => x.userId !== u.id);
    db.seedRecords = db.seedRecords.filter((x) => x.userId !== u.id);
    db.pestRecords = db.pestRecords.filter((x) => x.userId !== u.id);
    db.diseaseReports = db.diseaseReports.filter((x) => x.userId !== u.id);
    db.landReports = db.landReports.filter((x) => x.userId !== u.id);
    db.landParcels = db.landParcels.filter((x) => x.userId !== u.id);
    db.emailScans = db.emailScans.filter((x) => x.userId !== u.id);
    db.livestock = db.livestock.filter((x) => x.userId !== u.id);
    db.inventory = db.inventory.filter((x) => x.userId !== u.id);
    db.notifications = db.notifications.filter((x) => x.userId !== u.id);
    db.equipmentBookings = db.equipmentBookings.filter((x) => x.userId !== u.id);
    db.expertAppointments = db.expertAppointments.filter((x) => x.userId !== u.id);
    for (const [tok, uid] of Object.entries(db.sessions)) {
      if (uid === u.id) delete db.sessions[tok];
    }
    saveDb();
    res.json({ ok: true });
  });

  // Bulk workspace state fetch for authenticated user
  app.get('/api/workspace', authMiddleware, (req: AuthedRequest, res) => {
    const uid = req.user!.id;
    const nowMs = Date.now();
    let changed = false;
    for (const pump of db.pumpDevices) {
      if (pump.userId === uid && pump.status === 'running' && pump.autoShutoffAt) {
        const endMs = Date.parse(pump.autoShutoffAt);
        if (Number.isFinite(endMs) && nowMs >= endMs) {
          pump.status = 'idle';
          pump.autoShutoffAt = undefined;
          pump.lastDispatchNote = 'Auto-shutoff timer completed safely.';
          changed = true;
        }
      }
    }
    if (changed) saveDb();

    res.json({
      user: sanitizeUser(req.user!),
      fields: db.fields.filter((x) => x.userId === uid),
      tasks: db.tasks.filter((x) => x.userId === uid),
      expenses: db.expenses.filter((x) => x.userId === uid),
      revenues: db.revenues.filter((x) => x.userId === uid),
      soilRecords: db.soilRecords.filter((x) => x.userId === uid),
      irrigationLogs: db.irrigationLogs.filter((x) => x.userId === uid),
      pumps: db.pumpDevices.filter((x) => x.userId === uid),
      pumpLogs: db.pumpLogs.filter((x) => x.userId === uid).slice(0, 40),
      fertilizerRecords: db.fertilizerRecords.filter((x) => x.userId === uid),
      seedRecords: db.seedRecords.filter((x) => x.userId === uid),
      pestRecords: db.pestRecords.filter((x) => x.userId === uid),
      diseaseReports: db.diseaseReports.filter((x) => x.userId === uid),
      landReports: db.landReports.filter((x) => x.userId === uid),
      landParcels: db.landParcels.filter((x) => x.userId === uid),
      emailScans: db.emailScans.filter((x) => x.userId === uid),
      livestock: db.livestock.filter((x) => x.userId === uid),
      inventory: db.inventory.filter((x) => x.userId === uid),
      notifications: db.notifications.filter((x) => x.userId === uid),
      marketplace: db.marketplace,
      equipment: db.equipment,
      equipmentBookings: db.equipmentBookings.filter((x) => x.userId === uid),
      communityPosts: db.communityPosts,
      successStories: db.successStories,
      expertAppointments: db.expertAppointments.filter((x) => x.userId === uid),
    });
  });

  // GPS Land Boundary Mapping & Evidence Parcels
  app.post('/api/land-parcels', authMiddleware, (req: AuthedRequest, res) => {
    const { name, surveyNumber, cropPlanned, points, evidenceId } = req.body ?? {};
    const cleanName = String(name ?? '').trim();
    if (!cleanName) {
      res.status(400).json({ error: 'Parcel / field name is required.' });
      return;
    }
    const cleanPoints = Array.isArray(points)
      ? points
          .map((pt: any) => ({ lat: Number(pt?.lat), lng: Number(pt?.lng) }))
          .filter(
            (pt: any) =>
              Number.isFinite(pt.lat) &&
              Number.isFinite(pt.lng) &&
              Math.abs(pt.lat) <= 90 &&
              Math.abs(pt.lng) <= 180,
          )
      : [];

    if (cleanPoints.length < 3) {
      res.status(400).json({ error: 'Mark at least 3 boundary corners on the map to form a valid land polygon.' });
      return;
    }

    const areaSqMeters = computeGeodesicPolygonAreaSqMeters(cleanPoints);
    const perimeterMeters = computePolygonPerimeterMeters(cleanPoints);
    const centroid = computePolygonCentroid(cleanPoints);
    const { areaAcres, areaHectares, areaBigha } = convertSqMetersToUnits(areaSqMeters);

    const item = {
      id: `parcel-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: req.user!.id,
      name: cleanName,
      surveyNumber: surveyNumber ? String(surveyNumber).trim() : '',
      cropPlanned: cropPlanned ? String(cropPlanned).trim() : '',
      points: cleanPoints,
      areaSqMeters,
      areaAcres,
      areaHectares,
      areaBigha,
      perimeterMeters,
      centroid,
      evidenceId: typeof evidenceId === 'string' && evidenceId.trim() ? evidenceId.trim() : buildLandEvidenceId(cleanName),
      createdAt: new Date().toISOString(),
    };
    db.landParcels.unshift(item);
    saveDb();
    res.json({ item });
  });

  app.delete('/api/land-parcels/:id', authMiddleware, (req: AuthedRequest, res) => {
    const before = db.landParcels.length;
    db.landParcels = db.landParcels.filter(
      (p) => !(p.id === req.params.id && p.userId === req.user!.id),
    );
    if (db.landParcels.length === before) {
      res.status(404).json({ error: 'Land parcel record not found or access denied.' });
      return;
    }
    saveDb();
    res.json({ ok: true });
  });

  // Wi-Fi Agricultural Motor Pump Pairing & Live Remote Control
  app.get('/api/pumps', authMiddleware, (req: AuthedRequest, res) => {
    const uid = req.user!.id;
    res.json({
      pumps: db.pumpDevices.filter((p) => p.userId === uid),
      logs: db.pumpLogs.filter((l) => l.userId === uid).slice(0, 40),
    });
  });

  app.post('/api/pumps', authMiddleware, (req: AuthedRequest, res) => {
    const {
      name,
      fieldName,
      wifiSsid,
      controllerType = 'esp32-http',
      endpointUrl,
      authToken,
      relayPin = 5,
      horsePower = 3,
      autoShutoffMinutes = 30,
      dryRunCutoffMins = 5,
    } = req.body ?? {};

    const check = validatePumpConfig({
      name,
      wifiSsid,
      endpointUrl,
      horsePower: Number(horsePower),
      autoShutoffMinutes: Number(autoShutoffMinutes),
      dryRunCutoffMins: Number(dryRunCutoffMins),
      relayPin: Number(relayPin),
    });

    if (!check.valid) {
      res.status(400).json({ error: check.error });
      return;
    }

    const safeType =
      controllerType === 'shelly-tasmota' || controllerType === 'webhook'
        ? controllerType
        : 'esp32-http';

    const item = {
      id: `pump-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: req.user!.id,
      name: String(name).trim(),
      fieldName: String(fieldName || 'Main Plot').trim(),
      wifiSsid: String(wifiSsid).trim(),
      controllerType: safeType,
      endpointUrl: check.normalizedEndpoint,
      authToken: authToken ? String(authToken).trim().slice(0, 120) : '',
      relayPin: check.normalizedRelayPin,
      horsePower: check.normalizedHp,
      autoShutoffMinutes: check.normalizedAutoShutoffMins,
      dryRunCutoffMins: check.normalizedDryRunMins,
      status: 'idle' as const,
      totalRuntimeMinutes: 0,
      createdAt: new Date().toISOString(),
    };

    db.pumpDevices.unshift(item);
    saveDb();
    res.json({ item });
  });

  app.put('/api/pumps/:id', authMiddleware, (req: AuthedRequest, res) => {
    const pump = db.pumpDevices.find((p) => p.id === req.params.id && p.userId === req.user!.id);
    if (!pump) {
      res.status(404).json({ error: 'Wi-Fi motor pump device not found.' });
      return;
    }

    const check = validatePumpConfig({
      name: req.body?.name ?? pump.name,
      wifiSsid: req.body?.wifiSsid ?? pump.wifiSsid,
      endpointUrl: req.body?.endpointUrl ?? pump.endpointUrl,
      horsePower: Number(req.body?.horsePower ?? pump.horsePower),
      autoShutoffMinutes: Number(req.body?.autoShutoffMinutes ?? pump.autoShutoffMinutes),
      dryRunCutoffMins: Number(req.body?.dryRunCutoffMins ?? pump.dryRunCutoffMins),
      relayPin: Number(req.body?.relayPin ?? pump.relayPin),
    });

    if (!check.valid) {
      res.status(400).json({ error: check.error });
      return;
    }

    pump.name = String(req.body?.name ?? pump.name).trim();
    pump.fieldName = String(req.body?.fieldName ?? pump.fieldName).trim() || pump.fieldName;
    pump.wifiSsid = String(req.body?.wifiSsid ?? pump.wifiSsid).trim();
    pump.endpointUrl = check.normalizedEndpoint;
    pump.horsePower = check.normalizedHp;
    pump.autoShutoffMinutes = check.normalizedAutoShutoffMins;
    pump.dryRunCutoffMins = check.normalizedDryRunMins;
    pump.relayPin = check.normalizedRelayPin;
    if (
      req.body?.controllerType === 'esp32-http' ||
      req.body?.controllerType === 'shelly-tasmota' ||
      req.body?.controllerType === 'webhook'
    ) {
      pump.controllerType = req.body.controllerType;
    }
    if (typeof req.body?.authToken === 'string') {
      pump.authToken = req.body.authToken.trim().slice(0, 120);
    }

    saveDb();
    res.json({ item: pump });
  });

  app.post('/api/pumps/:id/command', authMiddleware, async (req: AuthedRequest, res) => {
    const pump = db.pumpDevices.find((p) => p.id === req.params.id && p.userId === req.user!.id);
    if (!pump) {
      res.status(404).json({ error: 'Wi-Fi motor pump device not found.' });
      return;
    }

    const action = req.body?.action === 'stop' ? 'stop' : 'start';
    const durationMins = Math.min(
      360,
      Math.max(1, Math.round(Number(req.body?.durationMinutes ?? pump.autoShutoffMinutes ?? 30))),
    );
    const lanReport = req.body?.lanResult as
      | { attempted?: boolean; ok?: boolean; statusText?: string }
      | undefined;

    const isLan = isPrivateLanEndpoint(pump.endpointUrl);
    const cmd = buildPumpCommandUrls(pump, action);
    let dispatchMode: 'server-http' | 'browser-lan' | 'virtual-relay' = 'virtual-relay';
    let dispatchStatus = '';
    let hardwareReachable = false;

    if (!isLan) {
      dispatchMode = 'server-http';
      try {
        const headers: Record<string, string> = {};
        if (pump.authToken) {
          headers.Authorization = `Bearer ${pump.authToken}`;
          headers['X-Pump-Token'] = pump.authToken;
        }
        const upstream = await fetch(cmd.primaryUrl, {
          method: cmd.method,
          headers,
          signal: AbortSignal.timeout(4500),
        });
        hardwareReachable = upstream.ok;
        dispatchStatus = upstream.ok
          ? `HTTP ${upstream.status} confirmed from ${pump.endpointUrl}`
          : `Endpoint responded HTTP ${upstream.status} (${upstream.statusText || 'Check firmware route'})`;
      } catch (err: any) {
        hardwareReachable = false;
        dispatchStatus = `Endpoint unreachable from cloud server (${err?.message || 'Timeout'}). Check Cloudflare/ngrok tunnel or Wi-Fi power.`;
      }
    } else if (lanReport?.attempted) {
      dispatchMode = 'browser-lan';
      hardwareReachable = Boolean(lanReport.ok);
      dispatchStatus =
        lanReport.statusText ||
        (lanReport.ok
          ? `Direct farm Wi-Fi dispatch sent to ${pump.endpointUrl}`
          : `Local IP ${pump.endpointUrl} did not respond in browser (check same Wi-Fi network or HTTPS mixed-content allowance).`);
    } else {
      dispatchMode = 'virtual-relay';
      dispatchStatus = `Schedule logged in KISAN SETU (local IP ${pump.endpointUrl} requires phone/browser on same Wi-Fi "${pump.wifiSsid}").`;
    }

    const nowIso = new Date().toISOString();
    let elapsedMins = 0;
    let estimatedLitres = 0;

    if (action === 'start') {
      pump.status = 'running';
      pump.lastStartedAt = nowIso;
      pump.autoShutoffAt = computePumpTargetEndIso(nowIso, durationMins);
      pump.lastDispatchMode = dispatchMode;
      pump.lastDispatchNote = dispatchStatus;
    } else {
      if (pump.lastStartedAt) {
        const elapsedSecs = Math.max(
          5,
          Math.floor((Date.now() - Date.parse(pump.lastStartedAt)) / 1000),
        );
        elapsedMins = Math.max(1, Math.round(elapsedSecs / 60));
        estimatedLitres = estimateWaterPumpedLitres(pump.horsePower, elapsedSecs);
        pump.totalRuntimeMinutes = (Number(pump.totalRuntimeMinutes) || 0) + elapsedMins;
      }
      pump.status = 'idle';
      pump.autoShutoffAt = undefined;
      pump.lastDispatchMode = dispatchMode;
      pump.lastDispatchNote = dispatchStatus;
    }

    const logItem = {
      id: `plog-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: req.user!.id,
      pumpId: pump.id,
      pumpName: pump.name,
      action,
      durationMinutes: action === 'start' ? durationMins : elapsedMins,
      estimatedWaterLitres: estimatedLitres,
      dispatchMode,
      dispatchStatus,
      timestamp: nowIso,
    };
    db.pumpLogs.unshift(logItem);
    db.pumpLogs = db.pumpLogs.slice(0, 200);

    saveDb();
    res.json({
      item: pump,
      log: logItem,
      hardwareReachable,
      commandUrl: cmd.primaryUrl,
    });
  });

  app.delete('/api/pumps/:id', authMiddleware, (req: AuthedRequest, res) => {
    const before = db.pumpDevices.length;
    db.pumpDevices = db.pumpDevices.filter(
      (p) => !(p.id === req.params.id && p.userId === req.user!.id),
    );
    if (db.pumpDevices.length === before) {
      res.status(404).json({ error: 'Wi-Fi motor pump device not found.' });
      return;
    }
    db.pumpLogs = db.pumpLogs.filter(
      (l) => !(l.pumpId === req.params.id && l.userId === req.user!.id),
    );
    saveDb();
    res.json({ ok: true });
  });

  // Generic owner-scoped CRUD helper for farmer collections
  function registerOwnerCrud(
    routePath: string,
    collectionKey: keyof Pick<
      DBSchema,
      | 'fields'
      | 'tasks'
      | 'expenses'
      | 'revenues'
      | 'soilRecords'
      | 'irrigationLogs'
      | 'fertilizerRecords'
      | 'seedRecords'
      | 'pestRecords'
      | 'livestock'
      | 'inventory'
    >,
    idPrefix: string,
  ) {
    app.post(routePath, authMiddleware, (req: AuthedRequest, res) => {
      const item = {
        ...req.body,
        id: `${idPrefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        userId: req.user!.id,
      };
      (db[collectionKey] as any[]).unshift(item);
      saveDb();
      res.json({ item });
    });

    app.put(`${routePath}/:id`, authMiddleware, (req: AuthedRequest, res) => {
      const list = db[collectionKey] as any[];
      const idx = list.findIndex((x) => x.id === req.params.id && x.userId === req.user!.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Record not found or access denied.' });
        return;
      }
      list[idx] = { ...list[idx], ...req.body, id: list[idx].id, userId: req.user!.id };
      saveDb();
      res.json({ item: list[idx] });
    });

    app.delete(`${routePath}/:id`, authMiddleware, (req: AuthedRequest, res) => {
      const list = db[collectionKey] as any[];
      const before = list.length;
      (db[collectionKey] as any[]) = list.filter((x) => !(x.id === req.params.id && x.userId === req.user!.id));
      if ((db[collectionKey] as any[]).length === before) {
        res.status(404).json({ error: 'Record not found or access denied.' });
        return;
      }
      saveDb();
      res.json({ ok: true });
    });
  }

  registerOwnerCrud('/api/fields', 'fields', 'fld');
  registerOwnerCrud('/api/tasks', 'tasks', 'tsk');
  registerOwnerCrud('/api/expenses', 'expenses', 'exp');
  registerOwnerCrud('/api/revenues', 'revenues', 'rev');
  registerOwnerCrud('/api/soil', 'soilRecords', 'soil');
  registerOwnerCrud('/api/irrigation', 'irrigationLogs', 'irr');
  registerOwnerCrud('/api/fertilizer', 'fertilizerRecords', 'fert');
  registerOwnerCrud('/api/seeds', 'seedRecords', 'seed');
  registerOwnerCrud('/api/pests', 'pestRecords', 'pest');
  registerOwnerCrud('/api/livestock', 'livestock', 'liv');
  registerOwnerCrud('/api/inventory', 'inventory', 'inv');

  // Notifications
  app.put('/api/notifications/:id/read', authMiddleware, (req: AuthedRequest, res) => {
    const n = db.notifications.find((x) => x.id === req.params.id && x.userId === req.user!.id);
    if (n) {
      n.read = true;
      saveDb();
    }
    res.json({ ok: true });
  });

  // Marketplace (with AI Verification Survey & Direct Buyer Purchase)
  app.get('/api/marketplace', (_req, res) => {
    res.json({ listings: db.marketplace.filter((l) => l.status !== 'flagged') });
  });

  app.post('/api/marketplace/verify-survey', authMiddleware, async (req: AuthedRequest, res) => {
    const {
      crop,
      quantityQuintals,
      pricePerQuintal,
      qualityGrade,
      location,
      description,
      survey,
    } = req.body ?? {};

    const preCheck = evaluateCropSurveyPreCheck({
      crop: String(crop ?? ''),
      quantityQuintals: Number(quantityQuintals),
      pricePerQuintal: Number(pricePerQuintal),
      description: String(description ?? ''),
      survey: {
        harvestStatus: String(survey?.harvestStatus ?? 'Ready at Farm / Warehouse'),
        moisturePercent: Number(survey?.moisturePercent ?? 12),
        inspectionAllowed: Boolean(survey?.inspectionAllowed),
        originDistrict: String(survey?.originDistrict ?? ''),
      },
      benchmarks: REFERENCE_MANDI_PRICES,
    });

    const completedAt = new Date().toISOString();
    if (!preCheck.passed) {
      res.json({
        surveyResult: {
          passed: false,
          riskLevel: preCheck.riskLevel,
          trustScore: preCheck.riskLevel === 'high' ? 22 : 48,
          summary: `Blocked by KISAN SETU Anti-Scam Protection: ${preCheck.flags[0]}`,
          flags: preCheck.flags,
          completedAt,
        },
        priceAnalysis: preCheck.priceAnalysis,
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        surveyResult: {
          passed: true,
          riskLevel: 'low',
          trustScore: 91,
          summary: `Passed deterministic anti-scam verification. ${preCheck.priceAnalysis.guidance}`,
          flags: [],
          completedAt,
        },
        priceAnalysis: preCheck.priceAnalysis,
      });
      return;
    }

    try {
      const { response } = await generateWithResilience(ai, (model, useThinking) => ({
        model,
        contents: `Inspect this farmer crop marketplace listing for scam, fraud, impossible harvest claim, advance-payment trap, or misleading pricing:
Seller: ${req.user!.name} (${req.user!.district}, ${req.user!.state})
Crop: ${crop}, Grade: ${qualityGrade}, Qty: ${quantityQuintals} quintals, Asking Price: ₹${pricePerQuintal}/qtl
Location: ${location}
Survey: Harvest Status=${survey?.harvestStatus}, Moisture=${survey?.moisturePercent}%, Method=${survey?.cultivationMethod}, Sample Inspection Allowed=${survey?.inspectionAllowed}, Origin=${survey?.originDistrict}, Dispatch Days=${survey?.directDispatchDays}
Mandi Benchmark: ${preCheck.priceAnalysis.guidance}
Farmer Description: ${description}`,
        config: {
          ...(useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              passed: { type: Type.BOOLEAN },
              riskLevel: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
              trustScore: { type: Type.NUMBER },
              summary: { type: Type.STRING },
              flags: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['passed', 'riskLevel', 'trustScore', 'summary', 'flags'],
          },
        },
      }));
      const rawJson = (response.text ?? '{}')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '');
      const parsed = JSON.parse(rawJson || '{}');
      res.json({
        surveyResult: {
          passed: Boolean(parsed.passed),
          riskLevel: parsed.riskLevel || 'low',
          trustScore: Number(parsed.trustScore ?? (parsed.passed ? 94 : 35)),
          summary: String(parsed.summary || preCheck.priceAnalysis.guidance),
          flags: Array.isArray(parsed.flags) ? parsed.flags : [],
          completedAt,
        },
        priceAnalysis: preCheck.priceAnalysis,
      });
    } catch {
      res.json({
        surveyResult: {
          passed: true,
          riskLevel: 'low',
          trustScore: 90,
          summary: `Verified via KISAN SETU pre-check rules. ${preCheck.priceAnalysis.guidance}`,
          flags: [],
          completedAt,
        },
        priceAnalysis: preCheck.priceAnalysis,
      });
    }
  });

  app.post('/api/marketplace', authMiddleware, (req: AuthedRequest, res) => {
    const {
      crop,
      quantityQuintals,
      pricePerQuintal,
      qualityGrade,
      location,
      availableFrom,
      description,
      imageUrl,
      surveyAnswers,
      aiSurvey,
      otpToken,
      sellerOtpContact,
    } = req.body ?? {};
    if (!crop?.trim() || Number(quantityQuintals) <= 0 || Number(pricePerQuintal) <= 0 || !location?.trim()) {
      res.status(400).json({ error: 'Crop, positive quantity, price, and location are required.' });
      return;
    }

    const sellerContactCheck = validateOtpContact(
      String(sellerOtpContact || req.user!.phone || req.user!.email || '').trim(),
    );
    if (!sellerContactCheck.valid || !sellerContactCheck.normalized) {
      res.status(400).json({
        error: sellerContactCheck.reason || 'A valid seller phone or email is required for OTP verification.',
      });
      return;
    }
    const sellerOtpCheck = consumeVerifiedOtpToken(
      otpToken,
      sellerContactCheck.normalized,
      'marketplace',
    );
    if (!sellerOtpCheck.valid) {
      res.status(400).json({ error: sellerOtpCheck.reason });
      return;
    }

    // Mandatory server-side anti-scam verification gate
    const preCheck = evaluateCropSurveyPreCheck({
      crop: String(crop),
      quantityQuintals: Number(quantityQuintals),
      pricePerQuintal: Number(pricePerQuintal),
      description: String(description ?? ''),
      survey: {
        harvestStatus: String(surveyAnswers?.harvestStatus ?? 'Ready at Farm / Warehouse'),
        moisturePercent: Number(surveyAnswers?.moisturePercent ?? 12),
        inspectionAllowed: Boolean(surveyAnswers?.inspectionAllowed),
        originDistrict: String(surveyAnswers?.originDistrict ?? location),
      },
      benchmarks: REFERENCE_MANDI_PRICES,
    });

    if (!preCheck.passed || !aiSurvey?.passed) {
      const reasons = preCheck.flags.length ? preCheck.flags : aiSurvey?.flags || ['AI Anti-Scam Survey approval is required before publishing.'];
      res.status(422).json({
        error: `Listing blocked by KISAN SETU Anti-Scam Protection: ${reasons[0]}`,
        flags: reasons,
      });
      return;
    }

    const sellerPhotoCheck = validateUploadedFarmerPhotoDataUrl(req.user!.photoUrl, { required: true });
    if (!sellerPhotoCheck.valid || !req.user!.farmerPhotoVerified) {
      res.status(403).json({
        error:
          sellerPhotoCheck.reason ||
          'A verified personal farmer identity photo is compulsory before selling crops. Google or website images are not allowed.',
      });
      return;
    }

    if (sellerContactCheck.channel === 'phone' && !req.user!.phone) {
      req.user!.phone = sellerContactCheck.normalized;
    }

    const listing = {
      id: `mkt-${Date.now()}`,
      sellerId: req.user!.id,
      sellerName: req.user!.name,
      sellerPhotoUrl: req.user!.photoUrl,
      sellerVerified: Boolean(req.user!.farmerPhotoVerified || req.user!.emailVerified),
      sellerPhone: sellerContactCheck.channel === 'phone' ? sellerContactCheck.normalized : req.user!.phone || undefined,
      sellerEmail: sellerContactCheck.channel === 'email' ? sellerContactCheck.normalized : req.user!.email || undefined,
      crop: String(crop).trim(),
      quantityQuintals: Number(quantityQuintals),
      pricePerQuintal: Number(pricePerQuintal),
      qualityGrade: qualityGrade || 'Grade A',
      location: String(location).trim(),
      availableFrom: availableFrom || new Date().toISOString().slice(0, 10),
      description: String(description ?? '').trim(),
      imageUrl: imageUrl || '/src/assets/images/harvest_grain_produce_1795511550483.jpg',
      status: 'active',
      surveyAnswers,
      aiSurvey: {
        ...aiSurvey,
        passed: true,
      },
      orders: [],
      enquiries: [],
      createdAt: new Date().toISOString(),
    };
    db.marketplace.unshift(listing);
    saveDb();
    res.json({ item: listing });
  });

  app.post('/api/marketplace/:id/order', authMiddleware, (req: AuthedRequest, res) => {
    const listing = db.marketplace.find((l) => l.id === req.params.id);
    if (!listing || listing.status !== 'active') {
      res.status(404).json({ error: 'Active crop listing not found.' });
      return;
    }
    if (listing.sellerId === req.user!.id) {
      res.status(400).json({ error: 'You cannot buy from your own crop listing.' });
      return;
    }
    const qty = Number(req.body?.quantityQuintals);
    const buyerContact = String(req.body?.buyerContact ?? req.user!.phone ?? req.user!.email ?? '').trim();
    const deliveryMode =
      req.body?.deliveryMode === 'Local Mandi Delivery'
        ? 'Local Mandi Delivery'
        : 'Farm Gate Pickup';
    const note = String(req.body?.note ?? '').trim();

    if (!Number.isFinite(qty) || qty <= 0 || qty > listing.quantityQuintals) {
      res.status(400).json({
        error: `Enter a valid quantity between 1 and ${listing.quantityQuintals} quintals.`,
      });
      return;
    }
    if (!buyerContact) {
      res.status(400).json({ error: 'Please provide your phone or email contact for farmer coordination.' });
      return;
    }

    const totalInr = Math.round(qty * listing.pricePerQuintal);
    const order = {
      id: `ord-${Date.now()}`,
      listingId: listing.id,
      buyerId: req.user!.id,
      buyerName: req.user!.name,
      buyerContact,
      quantityQuintals: qty,
      totalInr,
      deliveryMode,
      note,
      status: 'Requested',
      createdAt: new Date().toISOString(),
    };

    if (!Array.isArray(listing.orders)) listing.orders = [];
    listing.orders.unshift(order);
    listing.quantityQuintals = Number((listing.quantityQuintals - qty).toFixed(2));
    if (listing.quantityQuintals <= 0) {
      listing.quantityQuintals = 0;
      listing.status = 'sold';
    }

    db.notifications.unshift({
      id: `not-${Date.now()}`,
      userId: listing.sellerId,
      type: 'marketplace',
      title: `Direct Purchase Order: ${listing.crop}`,
      message: `${req.user!.name} ordered ${qty} qtl (₹${totalInr.toLocaleString('en-IN')}) via ${deliveryMode}. Contact: ${buyerContact}`,
      read: false,
      createdAt: new Date().toISOString(),
    });
    saveDb();
    res.json({ item: listing, order });
  });

  app.post('/api/marketplace/:id/enquiry', authMiddleware, (req: AuthedRequest, res) => {
    const listing = db.marketplace.find((l) => l.id === req.params.id);
    if (!listing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    const offerPriceRaw = Number(req.body?.offerPricePerQuintal ?? 0);
    const offerPrice = Number.isFinite(offerPriceRaw) && offerPriceRaw >= 0 ? offerPriceRaw : 0;
    const message = String(req.body?.message ?? '').trim();
    const buyerContact = String(req.body?.buyerContact ?? req.user!.phone ?? req.user!.email ?? '').trim();
    if (!message) {
      res.status(400).json({ error: 'Please enter a message for the farmer.' });
      return;
    }
    const enquiry = {
      id: `enq-${Date.now()}`,
      buyerName: req.user!.name,
      buyerLocation: `${req.user!.district}, ${req.user!.state}`,
      buyerContact,
      offerPricePerQuintal: offerPrice,
      message,
      createdAt: new Date().toISOString(),
    };
    listing.enquiries.unshift(enquiry);
    db.notifications.unshift({
      id: `not-${Date.now()}`,
      userId: listing.sellerId,
      type: 'marketplace',
      title: offerPrice > 0 ? `New buyer offer for ${listing.crop}` : `Buyer message for ${listing.crop}`,
      message: `${req.user!.name}: ${offerPrice > 0 ? `₹${offerPrice}/qtl · ` : ''}${message}`,
      read: false,
      createdAt: new Date().toISOString(),
    });
    saveDb();
    res.json({ item: listing });
  });

  app.post('/api/marketplace/:id/report', authMiddleware, (req: AuthedRequest, res) => {
    const listing = db.marketplace.find((l) => l.id === req.params.id);
    if (!listing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    listing.status = 'flagged';
    saveDb();
    res.json({ ok: true });
  });

  app.delete('/api/marketplace/:id', authMiddleware, (req: AuthedRequest, res) => {
    const before = db.marketplace.length;
    db.marketplace = db.marketplace.filter(
      (l) => !(l.id === req.params.id && (l.sellerId === req.user!.id || req.user!.role === 'admin')),
    );
    if (db.marketplace.length === before) {
      res.status(404).json({ error: 'Listing not found or permission denied.' });
      return;
    }
    saveDb();
    res.json({ ok: true });
  });

  // Equipment rental bookings
  app.post('/api/equipment/book', authMiddleware, (req: AuthedRequest, res) => {
    const { equipmentId, date, hours } = req.body ?? {};
    const eq = db.equipment.find((e) => e.id === equipmentId);
    if (!eq) {
      res.status(404).json({ error: 'Equipment not found.' });
      return;
    }
    const hrs = Number(hours);
    if (!date || !Number.isFinite(hrs) || hrs <= 0) {
      res.status(400).json({ error: 'Valid booking date and positive hours are required.' });
      return;
    }
    const booking = {
      id: `bk-${Date.now()}`,
      userId: req.user!.id,
      equipmentId: eq.id,
      equipmentName: eq.name,
      date,
      hours: hrs,
      totalCostInr: Math.round(eq.ratePerHourInr * hrs),
      status: 'Requested',
    };
    db.equipmentBookings.unshift(booking);
    saveDb();
    res.json({ item: booking });
  });

  app.put('/api/equipment/bookings/:id/cancel', authMiddleware, (req: AuthedRequest, res) => {
    const booking = db.equipmentBookings.find((b) => b.id === req.params.id && b.userId === req.user!.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    booking.status = 'Cancelled';
    saveDb();
    res.json({ item: booking });
  });

  // Community posts & expert appointments
  app.post('/api/community', authMiddleware, (req: AuthedRequest, res) => {
    const { topic, title, body, imageUrl } = req.body ?? {};
    if (!title?.trim() || !body?.trim()) {
      res.status(400).json({ error: 'Post title and description are required.' });
      return;
    }
    const post = {
      id: `post-${Date.now()}`,
      authorId: req.user!.id,
      authorName: req.user!.name,
      authorRole: req.user!.role === 'admin' ? 'verified-expert' : 'farmer',
      topic: topic || 'General Farming',
      title: String(title).trim(),
      body: String(body).trim(),
      imageUrl: imageUrl || undefined,
      likes: 0,
      comments: [],
      createdAt: new Date().toISOString(),
    };
    db.communityPosts.unshift(post);
    saveDb();
    res.json({ item: post });
  });

  app.post('/api/community/:id/like', authMiddleware, (req: AuthedRequest, res) => {
    const post = db.communityPosts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    post.likes = (post.likes ?? 0) + 1;
    saveDb();
    res.json({ item: post });
  });

  app.post('/api/community/:id/comment', authMiddleware, (req: AuthedRequest, res) => {
    const post = db.communityPosts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const text = String(req.body?.text ?? '').trim();
    if (!text) {
      res.status(400).json({ error: 'Comment text cannot be empty.' });
      return;
    }
    post.comments.push({
      id: `cmt-${Date.now()}`,
      authorName: req.user!.name,
      authorRole: req.user!.role === 'admin' ? 'verified-expert' : 'farmer',
      text,
      createdAt: new Date().toISOString(),
    });
    saveDb();
    res.json({ item: post });
  });

  app.post('/api/community/:id/report', authMiddleware, (req: AuthedRequest, res) => {
    const post = db.communityPosts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    post.reported = true;
    saveDb();
    res.json({ ok: true });
  });

  app.post('/api/experts/appointment', authMiddleware, (req: AuthedRequest, res) => {
    const { topic, preferredDate, notes } = req.body ?? {};
    if (!topic?.trim() || !preferredDate) {
      res.status(400).json({ error: 'Consultation topic and preferred date are required.' });
      return;
    }
    const appt = {
      id: `apt-${Date.now()}`,
      userId: req.user!.id,
      farmerName: req.user!.name,
      topic: String(topic).trim(),
      preferredDate,
      notes: String(notes ?? '').trim(),
      status: 'Pending Expert Review',
      createdAt: new Date().toISOString(),
    };
    db.expertAppointments.unshift(appt);
    saveDb();
    res.json({ item: appt });
  });

  // Admin endpoints (RBAC enforced)
  app.get('/api/admin/overview', authMiddleware, adminMiddleware, (_req, res) => {
    res.json({
      stats: {
        totalUsers: db.users.length,
        totalFields: db.fields.length,
        totalListings: db.marketplace.length,
        flaggedListings: db.marketplace.filter((l) => l.status === 'flagged').length,
        reportedPosts: db.communityPosts.filter((p) => p.reported).length,
        expertAppointments: db.expertAppointments.length,
        totalEnquiries: db.contactSubmissions.length,
      },
      users: db.users.map(sanitizeUser),
      marketplace: db.marketplace,
      communityPosts: db.communityPosts,
      expertAppointments: db.expertAppointments,
      contactSubmissions: db.contactSubmissions,
    });
  });

  app.put('/api/admin/marketplace/:id/moderate', authMiddleware, adminMiddleware, (req, res) => {
    const listing = db.marketplace.find((l) => l.id === req.params.id);
    if (!listing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    listing.status = req.body?.status === 'active' ? 'active' : 'flagged';
    saveDb();
    res.json({ item: listing });
  });

  app.delete('/api/admin/community/:id', authMiddleware, adminMiddleware, (req, res) => {
    db.communityPosts = db.communityPosts.filter((p) => p.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // =========================================================================
  // SERVER-SIDE GEMINI AI ROUTES (@google/genai)
  // =========================================================================

  function buildChatPayload(body: any, user: UserRecord) {
    const { message, history = [], language = 'auto', deepThinking = false, imageBase64, mimeType } = body ?? {};
    const userFields = db.fields.filter((f) => f.userId === user.id);

    const langMap: Record<string, string> = {
      en: 'Respond clearly and concisely in accessible English.',
      hi: 'Respond clearly and naturally in Hindi (Devanagari script).',
      bn: 'Respond clearly and naturally in Bengali (Bangla script).',
      ta: 'Respond clearly and naturally in Tamil.',
      te: 'Respond clearly and naturally in Telugu.',
      mr: 'Respond clearly and naturally in Marathi (Devanagari script).',
      pa: 'Respond clearly and naturally in Punjabi (Gurmukhi script).',
      gu: 'Respond clearly and naturally in Gujarati.',
      es: 'Respond clearly and naturally in Spanish.',
      ar: 'Respond clearly and naturally in Arabic.',
      fr: 'Respond clearly and naturally in French.',
    };

    const langInstruction =
      language === 'auto' || !langMap[language]
        ? "Detect the exact language and script of the user's latest message (Hindi, Hinglish, Bengali, Tamil, Telugu, Marathi, Punjabi, Gujarati, English, Spanish, Arabic, French, or any world language) and reply fluently in THAT SAME language."
        : langMap[language];

    const farmContext = `User role=${user.role}, Name=${user.name}, Location=${user.district}, ${user.state}, Land=${user.landArea} ${user.landUnit}, Soil=${user.soilType}, Water=${user.waterSource}, Method=${user.farmingMethod}, Active Fields=${userFields.map((f) => `${f.name}: ${f.currentCrop} (sown ${f.sowingDate})`).join('; ') || 'None added yet'}.`;

    const systemInstruction = `You are KISAN SETU AI ("Apne Khet Se Bhavishya Tak, AI ka Saath!"), a fast, accurate, trustworthy digital agronomy and direct-crop-market assistant.
${langInstruction}
${farmContext}
Rules:
1. Be concise, well-structured (short bold headings + bullet points), and immediately actionable.
2. Explicitly distinguish verified farm context from general agronomic guidance.
3. Never recommend banned or unregistered pesticides. Include PPE and pre-harvest interval caution if chemical sprays are discussed.
4. For severe crop disease, chemical dosing, or major financial decisions, advise confirming with a local Krishi Vigyan Kendra (KVK) or agronomist.`;

    const contents: any[] = [];
    for (const turn of (history as any[]).slice(-6)) {
      if (turn?.text) {
        contents.push({
          role: turn.role === 'model' ? 'model' : 'user',
          parts: [{ text: String(turn.text) }],
        });
      }
    }

    const currentParts: any[] = [];
    if (imageBase64 && mimeType) {
      currentParts.push({
        inlineData: {
          mimeType: String(mimeType),
          data: String(imageBase64).replace(/^data:[^;]+;base64,/, ''),
        },
      });
    }
    currentParts.push({ text: String(message || 'Please examine this crop image and advise.') });
    contents.push({ role: 'user', parts: currentParts });

    return { systemInstruction, contents, deepThinking: Boolean(deepThinking) };
  }

  // 1a. Streaming AI Farming Assistant (SSE for low-latency first token)
  app.post('/api/ai/chat/stream', authMiddleware, async (req: AuthedRequest, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to enable live KISAN SETU AI responses.',
      });
      return;
    }

    const { message, imageBase64 } = req.body ?? {};
    if (!message?.trim() && !imageBase64) {
      res.status(400).json({ error: 'Please enter a farming question or attach a crop photo.' });
      return;
    }

    const { systemInstruction, contents, deepThinking } = buildChatPayload(req.body, req.user!);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const tryModels: { model: string; useThinking: boolean }[] = [
      { model: 'gemini-4-hydrogen', useThinking: true },
      { model: 'gemini-3.1-flash-lite', useThinking: false },
    ];

    let streamed = false;
    let usedModel = 'gemini-4-hydrogen';
    let lastError: any = null;

    for (const attempt of tryModels) {
      try {
        const stream = await ai.models.generateContentStream({
          model: attempt.model,
          contents,
          config: {
            systemInstruction,
            ...(attempt.useThinking
              ? {
                  thinkingConfig: {
                    thinkingLevel: deepThinking ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
                  },
                }
              : {}),
          },
        });
        usedModel = attempt.model;
        for await (const chunk of stream) {
          const txt = chunk.text;
          if (txt) {
            streamed = true;
            res.write(`data: ${JSON.stringify({ chunk: txt })}\n\n`);
          }
        }
        if (streamed) break;
      } catch (err: any) {
        lastError = err;
        if (streamed) break;
      }
    }

    if (!streamed) {
      const info = extractGeminiErrorMessage(lastError || new Error('AI stream failed.'));
      res.write(`data: ${JSON.stringify({ error: info.message })}\n\n`);
      res.end();
      return;
    }

    res.write(
      `data: ${JSON.stringify({
        done: true,
        model: usedModel,
        thinkingLevel: usedModel === 'gemini-4-hydrogen' ? (deepThinking ? 'HIGH' : 'LOW') : 'STANDARD',
        disclaimer: 'AI-generated agronomic guidance. Confirm high-risk chemical or disease decisions with your local KVK expert.',
      })}\n\n`,
    );
    res.end();
  });

  // 1b. Non-streaming AI Farming Assistant (fast LOW thinking default)
  app.post('/api/ai/chat', authMiddleware, async (req: AuthedRequest, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to enable live KISAN SETU AI responses.',
      });
      return;
    }

    const { message, imageBase64 } = req.body ?? {};
    if (!message?.trim() && !imageBase64) {
      res.status(400).json({ error: 'Please enter a farming question or attach a crop photo.' });
      return;
    }

    const { systemInstruction, contents, deepThinking } = buildChatPayload(req.body, req.user!);

    try {
      const { response, model: usedModel } = await generateWithResilience(ai, (model, useThinking) => ({
        model,
        contents,
        config: {
          systemInstruction,
          ...(useThinking
            ? {
                thinkingConfig: {
                  thinkingLevel: deepThinking ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
                },
              }
            : {}),
        },
      }));

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'AI model returned an empty response. Please try rephrasing.' });
        return;
      }

      res.json({
        reply,
        model: usedModel,
        thinkingLevel: usedModel === 'gemini-4-hydrogen' ? (deepThinking ? 'HIGH' : 'LOW') : 'STANDARD',
        disclaimer: 'AI-generated agronomic guidance. Confirm high-risk chemical or disease decisions with your local KVK expert.',
      });
    } catch (err: any) {
      const info = extractGeminiErrorMessage(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // 1c. Krishi Guru Aarav Fast Voice/Text Talking Advisor (SSE streaming)
  app.post('/api/ai/aarav-talk', authMiddleware, async (req: AuthedRequest, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to talk with Krishi Guru Aarav.',
      });
      return;
    }

    const { message, chatLanguage = 'auto', history = [] } = req.body ?? {};
    if (!String(message ?? '').trim()) {
      res.status(400).json({ error: 'Please speak or type a question for Krishi Guru Aarav.' });
      return;
    }

    const userFields = db.fields.filter((f) => f.userId === req.user!.id);
    const langInstruction =
      chatLanguage === 'auto'
        ? "Detect the farmer's exact language/script (Hindi, Hinglish, English, Bengali, Marathi, Punjabi, Tamil, Telugu, Gujarati, or any language) and respond naturally in THAT SAME language."
        : `Respond clearly and warmly in ${resolveLanguageName(chatLanguage)}.`;

    const aaravSystemInstruction = `You are Krishi Guru Aarav, KISAN SETU's warm, fast-responding Indian agronomy & crop health voice advisor.
${langInstruction}
Farmer context: Name=${req.user!.name}, District=${req.user!.district}, ${req.user!.state}, Soil=${req.user!.soilType}, Water=${req.user!.waterSource}, Crops=${userFields.map((f) => f.currentCrop).join(', ') || req.user!.mainCrops.join(', ') || 'General Indian Crops'}.

Always structure your answer clearly and concisely with these exact bold headings so it is easy to read and listen to aloud:
**Top Symptoms & Cause**
- 2 short, concrete field symptoms and likely root cause.
**Best Immediate Choices**
- 2 highest-impact safe actions the farmer can take today.
**Step-by-Step Prevention**
- 2-3 clear numbered steps to stop spread across the plot.
**Organic & Natural Methods**
- Specific bio-inputs & natural remedies (Neem Oil 1500 PPM, Trichoderma viride, Pseudomonas fluorescens, Jeevamrut, sticky/pheromone traps, buttermilk/cow-urine fermented sprays where helpful).
- Close with one brief sentence reminding the farmer to verify severe outbreaks or chemical dosing with their local Krishi Vigyan Kendra (KVK).`;

    const contents: any[] = [];
    for (const turn of (Array.isArray(history) ? history : []).slice(-6)) {
      if (turn?.text) {
        contents.push({
          role: turn.role === 'assistant' || turn.role === 'model' ? 'model' : 'user',
          parts: [{ text: String(turn.text) }],
        });
      }
    }
    contents.push({ role: 'user', parts: [{ text: String(message).trim() }] });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const tryModels: { model: string; useThinking: boolean }[] = [
      { model: 'gemini-4-hydrogen', useThinking: true },
      { model: 'gemini-3.1-flash-lite', useThinking: false },
    ];

    let streamed = false;
    let usedModel = 'gemini-4-hydrogen';
    let lastError: any = null;

    for (const attempt of tryModels) {
      try {
        const stream = await ai.models.generateContentStream({
          model: attempt.model,
          contents,
          config: {
            systemInstruction: aaravSystemInstruction,
            ...(attempt.useThinking
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        });
        usedModel = attempt.model;
        for await (const chunk of stream) {
          const txt = chunk.text;
          if (txt) {
            streamed = true;
            res.write(`data: ${JSON.stringify({ chunk: txt })}\n\n`);
          }
        }
        if (streamed) break;
      } catch (err: any) {
        lastError = err;
        if (streamed) break;
      }
    }

    if (!streamed) {
      const info = extractGeminiErrorMessage(lastError || new Error('Krishi Guru Aarav stream failed.'));
      res.write(`data: ${JSON.stringify({ error: info.message })}\n\n`);
      res.end();
      return;
    }

    res.write(`data: ${JSON.stringify({ done: true, model: usedModel })}\n\n`);
    res.end();
  });

  // 2. AI Crop Doctor (Fast, Clinical & Predictable Structured Output)
  app.post('/api/ai/crop-doctor', authMiddleware, async (req: AuthedRequest, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini Vision AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to run real crop disease image analysis.',
      });
      return;
    }

    const { crop, plantPart, imageBase64, mimeType, language = 'en' } = req.body ?? {};
    if (!imageBase64 || !mimeType) {
      res.status(400).json({ error: 'Please capture or upload a crop photograph to analyze.' });
      return;
    }

    const langHint = resolveLanguageName(language);

    try {
      const { response } = await generateWithResilience(ai, (model, useThinking) => ({
        model,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType),
                data: String(imageBase64).replace(/^data:[^;]+;base64,/, ''),
              },
            },
            {
              text: `You are KISAN SETU AI Crop Pathologist. Analyze this plant photograph professionally and concisely.
Reported crop: ${crop || 'Not specified'}. Plant part: ${plantPart || 'Leaf'}. Respond in ${langHint}.
Rules:
- Keep every bullet concise, practical, and clinical.
- Never fabricate confidence percentages; use clear qualitative confidenceLabel.
- If blurry, dark, or not a plant, set healthStatus="Inconclusive / Retake Photo", severityLevel="Unknown", and explain what photo improvement is needed.
- Separate organic/cultural care from chemical care (always include PPE & pre-harvest interval safety notes).`,
            },
          ],
        },
        config: {
          ...(useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cropIdentified: { type: Type.STRING },
              healthStatus: {
                type: Type.STRING,
                enum: [
                  'Healthy',
                  'Mild Stress',
                  'Moderate Disease Risk',
                  'Severe Outbreak',
                  'Inconclusive / Retake Photo',
                ],
              },
              severityLevel: {
                type: Type.STRING,
                enum: ['None', 'Low', 'Moderate', 'High', 'Unknown'],
              },
              possibleCondition: { type: Type.STRING },
              confidenceLabel: {
                type: Type.STRING,
                description: 'Qualitative honesty label such as Moderate visual match, Low / Uncertain, or Healthy appearance.',
              },
              symptoms: { type: Type.ARRAY, items: { type: Type.STRING } },
              causes: { type: Type.ARRAY, items: { type: Type.STRING } },
              organicTreatment: { type: Type.ARRAY, items: { type: Type.STRING } },
              chemicalCareWithPpe: { type: Type.ARRAY, items: { type: Type.STRING } },
              prevention: { type: Type.ARRAY, items: { type: Type.STRING } },
              nextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              requiresExpertVerification: { type: Type.BOOLEAN },
            },
            required: [
              'cropIdentified',
              'healthStatus',
              'severityLevel',
              'possibleCondition',
              'confidenceLabel',
              'symptoms',
              'causes',
              'organicTreatment',
              'chemicalCareWithPpe',
              'prevention',
              'nextSteps',
              'requiresExpertVerification',
            ],
          },
        },
      }));

      const rawJson = (response.text ?? '{}')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '');
      const parsed = JSON.parse(rawJson || '{}');
      const report = {
        id: `diag-${Date.now()}`,
        userId: req.user!.id,
        crop: parsed.cropIdentified || crop || 'Unspecified crop',
        plantPart: plantPart || 'Leaf',
        healthStatus: parsed.healthStatus || 'Inconclusive / Retake Photo',
        severityLevel: parsed.severityLevel || 'Unknown',
        possibleCondition: parsed.possibleCondition || 'Inconclusive visual analysis',
        confidenceLabel: parsed.confidenceLabel || 'Uncertain — confirm with agronomist',
        symptoms: Array.isArray(parsed.symptoms) ? parsed.symptoms : [],
        causes: Array.isArray(parsed.causes) ? parsed.causes : [],
        organicTreatment: Array.isArray(parsed.organicTreatment) ? parsed.organicTreatment : [],
        chemicalCareWithPpe: Array.isArray(parsed.chemicalCareWithPpe) ? parsed.chemicalCareWithPpe : [],
        prevention: Array.isArray(parsed.prevention) ? parsed.prevention : [],
        nextSteps: Array.isArray(parsed.nextSteps) ? parsed.nextSteps : [],
        requiresExpertVerification: parsed.requiresExpertVerification !== false,
        createdAt: new Date().toISOString(),
        source: 'gemini-vision' as const,
      };
      db.diseaseReports.unshift(report);
      saveDb();
      res.json({ report });
    } catch (err: any) {
      const info = extractGeminiErrorMessage(err);
      res.status(info.status).json({
        error: `AI Crop Doctor could not complete analysis: ${info.message}`,
      });
    }
  });

  // 3. AI Deep Crop Plan Synthesis (optional enhancement over deterministic scoring)
  app.post('/api/ai/crop-recommend', authMiddleware, async (req: AuthedRequest, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured. Deterministic agronomic scoring remains available above.',
      });
      return;
    }
    const { soilType, ph, season, waterAvailability, landAreaAcres, budgetInr, district, state } = req.body ?? {};
    try {
      const { response } = await generateWithResilience(ai, (model, useThinking) => ({
        model,
        contents: `Provide a concise, practical seasonal crop planning note for a farmer in ${district || req.user!.district}, ${state || req.user!.state}. Soil: ${soilType}, pH: ${ph}, Season: ${season}, Water: ${waterAvailability}, Area: ${landAreaAcres} acres, Budget: ₹${budgetInr}. Mention rotation advice, key risks, and clearly state that yield and revenue depend on weather and market rates.`,
        config: useThinking
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : undefined,
      }));
      res.json({ advisory: response.text?.trim() ?? '' });
    } catch (err: any) {
      const info = extractGeminiErrorMessage(err);
      res.status(info.status).json({ error: `AI planning synthesis unavailable: ${info.message}` });
    }
  });

  // 4. AI Farmer Photo Authenticity Check (blocks missing, Google/website, or stock images)
  app.post('/api/ai/verify-farmer-photo', async (req, res) => {
    const { photoBase64, fileName } = req.body ?? {};
    try {
      const result = await verifyFarmerPhotoWithAI(
        typeof photoBase64 === 'string' ? photoBase64 : undefined,
        typeof fileName === 'string' ? fileName : undefined,
      );

      const tok = getBearerTokenFromReq(req);
      if (tok && db.sessions[tok]) {
        const user = db.users.find((u) => u.id === db.sessions[tok]);
        if (user) {
          user.farmerPhotoVerified = result.approved;
          user.farmerPhotoVerifyNote = result.reason;
          if (result.approved && typeof photoBase64 === 'string') {
            user.photoUrl = photoBase64.trim();
          }
          saveDb();
        }
      }

      res.json({
        approved: result.approved,
        reason: result.reason,
        verificationSource: result.verificationSource,
      });
    } catch (err: any) {
      const info = extractGeminiErrorMessage(err);
      res.status(info.status).json({
        error: `AI photo verification could not complete: ${info.message}`,
      });
    }
  });

  // 5. AI Land Adviser (Photo -> Best Crop Choice, Land-Facing Diseases, Prevention, Step-by-Step Organic & Medicine Care)
  app.post('/api/ai/land-adviser', authMiddleware, async (req: AuthedRequest, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini Vision AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets to run AI Land Adviser photo analysis.',
      });
      return;
    }

    const {
      imageBase64,
      fileName,
      district,
      state,
      season = 'Kharif',
      landAreaAcres,
      notes,
      language = 'en',
    } = req.body ?? {};

    const photoCheck = validateUploadedFarmerPhotoDataUrl(imageBase64, {
      required: true,
      fileName: typeof fileName === 'string' ? fileName : undefined,
    });
    if (!photoCheck.valid) {
      res.status(400).json({ error: photoCheck.reason });
      return;
    }

    const match = String(imageBase64).trim().match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i);
    const mimeType = match?.[1] || 'image/jpeg';
    const base64Data = match?.[2] || String(imageBase64).replace(/^data:[^;]+;base64,/, '');
    const langHint = resolveLanguageName(language);
    const cleanDistrict = String(district || req.user!.district || 'Karnal').trim();
    const cleanState = String(state || req.user!.state || 'Haryana').trim();
    const safeSeason: 'Kharif' | 'Rabi' | 'Zaid' =
      season === 'Rabi' ? 'Rabi' : season === 'Zaid' ? 'Zaid' : 'Kharif';

    try {
      const { response } = await generateWithResilience(ai, (model, useThinking) => ({
        model,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: `You are KISAN SETU Senior Land & Agronomy Adviser.
Analyze this farm land / field photograph carefully and respond in ${langHint}.
Location context: ${cleanDistrict}, ${cleanState}. Target season: ${safeSeason}. Land area: ${landAreaAcres || req.user!.landArea || 2} acres. Farmer notes: ${notes || 'None'}.
Requirements:
1. Evaluate visible soil color, surface texture/cracking, moisture/waterlogging/drainage cues, slope, residue, and weed cover honestly. (Remember cameras cannot measure exact chemical NPK, so note when lab Soil Health Card verification helps.)
2. Recommend 3 suitable crops for this specific land & season, AND clearly highlight the single #1 bestCropChoice with rationale, sowingWindow, and careSummary.
3. Identify landFacingDiseases — soil-borne pathogens, root rots, wilts, fungal/bacterial blights, or terrain-linked disease pressures this land is prone to.
4. Provide actionable preventionMethods.
5. Provide organicMethodsStepByStep (at least 2 methods, each with clear numbered/ordered steps).
6. Provide medicinesAndTreatmentsStepByStep (registered seed treatments / bio-fungicides / targeted medicines with targetDisease, mandatory PPE & pre-harvest safety ppeNote, and step-by-step application guidelines).`,
            },
          ],
        },
        config: {
          ...(useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              landConditionSummary: { type: Type.STRING },
              soilAppearance: { type: Type.STRING },
              moistureAndDrainage: { type: Type.STRING },
              recommendedCrops: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    crop: { type: Type.STRING },
                    suitabilityReason: { type: Type.STRING },
                    waterNeed: { type: Type.STRING },
                    expectedDurationDays: { type: Type.STRING },
                  },
                  required: ['crop', 'suitabilityReason', 'waterNeed', 'expectedDurationDays'],
                },
              },
              bestCropChoice: {
                type: Type.OBJECT,
                properties: {
                  crop: { type: Type.STRING },
                  whyBest: { type: Type.STRING },
                  sowingWindow: { type: Type.STRING },
                  careSummary: { type: Type.STRING },
                },
                required: ['crop', 'whyBest', 'sowingWindow', 'careSummary'],
              },
              landFacingDiseases: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    diseaseName: { type: Type.STRING },
                    riskLevel: { type: Type.STRING, enum: ['Low', 'Moderate', 'High'] },
                    triggersOnThisLand: { type: Type.STRING },
                  },
                  required: ['diseaseName', 'riskLevel', 'triggersOnThisLand'],
                },
              },
              preventionMethods: { type: Type.ARRAY, items: { type: Type.STRING } },
              organicMethodsStepByStep: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['title', 'steps'],
                },
              },
              medicinesAndTreatmentsStepByStep: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    targetDisease: { type: Type.STRING },
                    ppeNote: { type: Type.STRING },
                    steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['name', 'targetDisease', 'ppeNote', 'steps'],
                },
              },
              requiresLabOrKvkCheck: { type: Type.BOOLEAN },
            },
            required: [
              'landConditionSummary',
              'soilAppearance',
              'moistureAndDrainage',
              'recommendedCrops',
              'bestCropChoice',
              'landFacingDiseases',
              'preventionMethods',
              'organicMethodsStepByStep',
              'medicinesAndTreatmentsStepByStep',
              'requiresLabOrKvkCheck',
            ],
          },
        },
      }));

      const rawJson = (response.text ?? '{}')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '');
      const parsed = JSON.parse(rawJson || '{}');
      const report = {
        id: `land-${Date.now()}`,
        userId: req.user!.id,
        imageDataUrl: String(imageBase64).trim(),
        district: cleanDistrict,
        state: cleanState,
        season: safeSeason,
        landAreaAcres: landAreaAcres ? Number(landAreaAcres) : req.user!.landArea,
        landConditionSummary: String(parsed.landConditionSummary || ''),
        soilAppearance: String(parsed.soilAppearance || ''),
        moistureAndDrainage: String(parsed.moistureAndDrainage || ''),
        recommendedCrops: Array.isArray(parsed.recommendedCrops) ? parsed.recommendedCrops : [],
        bestCropChoice: parsed.bestCropChoice || {
          crop: 'Verify with KVK',
          whyBest: 'Insufficient visual detail',
          sowingWindow: 'Seasonal window',
          careSummary: 'Retake clear daylight field photo.',
        },
        landFacingDiseases: Array.isArray(parsed.landFacingDiseases) ? parsed.landFacingDiseases : [],
        preventionMethods: Array.isArray(parsed.preventionMethods) ? parsed.preventionMethods : [],
        organicMethodsStepByStep: Array.isArray(parsed.organicMethodsStepByStep)
          ? parsed.organicMethodsStepByStep
          : [],
        medicinesAndTreatmentsStepByStep: Array.isArray(parsed.medicinesAndTreatmentsStepByStep)
          ? parsed.medicinesAndTreatmentsStepByStep
          : [],
        requiresLabOrKvkCheck: parsed.requiresLabOrKvkCheck !== false,
        createdAt: new Date().toISOString(),
        source: 'gemini-vision' as const,
      };
      db.landReports.unshift(report);
      saveDb();
      res.json({ report });
    } catch (err: any) {
      const info = extractGeminiErrorMessage(err);
      res.status(info.status).json({
        error: `AI Land Adviser could not complete analysis: ${info.message}`,
      });
    }
  });

  app.delete('/api/land-adviser/:id', authMiddleware, (req: AuthedRequest, res) => {
    const before = db.landReports.length;
    db.landReports = db.landReports.filter(
      (r) => !(r.id === req.params.id && r.userId === req.user!.id),
    );
    if (db.landReports.length === before) {
      res.status(404).json({ error: 'Land adviser report not found.' });
      return;
    }
    saveDb();
    res.json({ ok: true });
  });

  // 6. Email Scanner AI (Phishing, PM-KISAN / KCC Scam, Buyer Fraud & Safe Notice Inspector)
  app.post('/api/ai/email-scanner', authMiddleware, async (req: AuthedRequest, res) => {
    const {
      senderName = '',
      senderEmail = '',
      replyTo = '',
      subject = '',
      body = '',
      rawEml = '',
      attachments = [],
      language = 'en',
    } = req.body ?? {};

    const parsed = typeof rawEml === 'string' && rawEml.trim() ? parseRawEmailText(rawEml) : null;
    const cleanSenderName = String(senderName || parsed?.senderName || '').trim().slice(0, 120);
    const cleanSenderEmail = String(senderEmail || parsed?.senderEmail || '').trim().slice(0, 180);
    const cleanReplyTo = String(replyTo || parsed?.replyTo || '').trim().slice(0, 180);
    const cleanSubject = String(subject || parsed?.subject || '').trim().slice(0, 240);
    const cleanBody = String(body || parsed?.body || '').trim().slice(0, 12000);
    const cleanAttachments = Array.from(
      new Set([
        ...(Array.isArray(attachments) ? attachments.map((a: any) => String(a).trim()).filter(Boolean) : []),
        ...(parsed?.attachments || []),
      ]),
    ).slice(0, 15);

    if (!cleanSubject && !cleanBody) {
      res.status(400).json({ error: 'Please paste email text, headers, or upload an .eml file to scan.' });
      return;
    }

    const heuristics = analyzeEmailHeuristics({
      senderName: cleanSenderName,
      senderEmail: cleanSenderEmail,
      replyTo: cleanReplyTo,
      subject: cleanSubject,
      body: cleanBody,
      attachments: cleanAttachments,
    });

    const fallbackReport = {
      id: `escan-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: req.user!.id,
      senderName: cleanSenderName || 'Unknown Sender',
      senderEmail: cleanSenderEmail || 'Not provided',
      replyTo: cleanReplyTo || undefined,
      subject: cleanSubject || 'No Subject',
      bodyPreview: cleanBody.slice(0, 260),
      verdict: heuristics.verdictHint,
      riskScore: heuristics.heuristicScore,
      category:
        heuristics.verdictHint === 'Safe'
          ? 'Safe Agricultural Notice'
          : heuristics.flags.some((f) => f.title.toLowerCase().includes('attachment'))
            ? 'Malware / Dangerous Attachment'
            : heuristics.flags.some((f) => f.title.toLowerCase().includes('pm-kisan') || f.title.toLowerCase().includes('govt'))
              ? 'PM-KISAN / Subsidy Phishing'
              : heuristics.flags.some((f) => f.title.toLowerCase().includes('advance'))
                ? 'Fake Buyer / Advance-Fee Scam'
                : 'Suspicious / Phishing Attempt',
      summary:
        heuristics.flags.length > 0
          ? `Detected ${heuristics.flags.length} security warning(s): ${heuristics.flags.map((f) => f.title).slice(0, 2).join('; ')}.`
          : 'No obvious phishing links, advance-fee patterns, or spoofed domain indicators were found. Still confirm unexpected payment requests directly.',
      redFlags: heuristics.flags,
      extractedLinks: heuristics.extractedLinks,
      recommendedActions:
        heuristics.verdictHint === 'Safe'
          ? [
              'Verify sender domain matches official portals (e.g. .gov.in or your known FPO) before sharing documents.',
              'Never share OTPs, ATM PINs, or bank passbook photos by email.',
            ]
          : [
              'Do NOT click links, download attachments, or reply with Aadhaar, OTP, or bank details.',
              'Block and delete this email immediately.',
              'Report cyber/financial fraud attempts on India helpline 1930 or cybercrime.gov.in.',
            ],
      replyGuidance:
        heuristics.verdictHint === 'Safe'
          ? 'Safe to read. Reply only via official contact channels.'
          : 'Do not reply to this email or call phone numbers listed inside it.',
      source: 'heuristic' as const,
      createdAt: new Date().toISOString(),
    };

    const ai = getGeminiClient();
    if (!ai) {
      db.emailScans.unshift(fallbackReport);
      db.emailScans = db.emailScans.slice(0, 120);
      saveDb();
      res.json({ report: fallbackReport, heuristics });
      return;
    }

    const langHint = resolveLanguageName(language);
    try {
      const { response } = await generateWithResilience(ai, (model, useThinking) => ({
        model,
        contents: `You are KISAN SETU Agricultural Email Security & Anti-Scam Inspector.
Analyze this email carefully for phishing, PM-KISAN / KCC subsidy scams, fake crop buyer advance-fee fraud, UPI/OTP theft, domain spoofing, or malware risk.
Respond in ${langHint}.
Email metadata:
- Sender Name: ${cleanSenderName || 'Not provided'}
- Sender Email: ${cleanSenderEmail || 'Not provided'}
- Reply-To: ${cleanReplyTo || 'Not provided'}
- Subject: ${cleanSubject || 'Not provided'}
- Attachment Filenames: ${cleanAttachments.join(', ') || 'None'}
- Deterministic Pre-Check Score: ${heuristics.heuristicScore}/100 (${heuristics.verdictHint})
- Heuristic Flags: ${JSON.stringify(heuristics.flags)}
- Extracted Links: ${JSON.stringify(heuristics.extractedLinks)}

Email Body:
${cleanBody.slice(0, 6000)}

Important rules:
- If heuristicScore >= 55 or dangerous attachments/lookalike govt domains exist, never rate it "Safe".
- Keep explanations crisp, farmer-friendly, and practical.`,
        config: {
          ...(useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              verdict: { type: Type.STRING, enum: ['Safe', 'Suspicious', 'High-Risk Scam'] },
              riskScore: { type: Type.NUMBER },
              category: { type: Type.STRING },
              summary: { type: Type.STRING },
              redFlags: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    severity: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
                    title: { type: Type.STRING },
                    detail: { type: Type.STRING },
                  },
                  required: ['severity', 'title', 'detail'],
                },
              },
              recommendedActions: { type: Type.ARRAY, items: { type: Type.STRING } },
              replyGuidance: { type: Type.STRING },
            },
            required: ['verdict', 'riskScore', 'category', 'summary', 'redFlags', 'recommendedActions', 'replyGuidance'],
          },
        },
      }));

      const rawJson = (response.text ?? '{}')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '');
      const parsedAi = JSON.parse(rawJson || '{}');
      const aiScore = Number.isFinite(Number(parsedAi.riskScore))
        ? Math.max(0, Math.min(100, Math.round(Number(parsedAi.riskScore))))
        : heuristics.heuristicScore;
      const mergedScore = Math.max(aiScore, heuristics.heuristicScore);
      const verdict =
        mergedScore >= 55
          ? 'High-Risk Scam'
          : parsedAi.verdict === 'High-Risk Scam' || parsedAi.verdict === 'Suspicious' || mergedScore >= 25
            ? (parsedAi.verdict === 'High-Risk Scam' ? 'High-Risk Scam' : 'Suspicious')
            : 'Safe';

      const mergedFlags = Array.isArray(parsedAi.redFlags) && parsedAi.redFlags.length > 0
        ? parsedAi.redFlags
        : heuristics.flags;

      const report = {
        id: fallbackReport.id,
        userId: req.user!.id,
        senderName: cleanSenderName || 'Unknown Sender',
        senderEmail: cleanSenderEmail || 'Not provided',
        replyTo: cleanReplyTo || undefined,
        subject: cleanSubject || 'No Subject',
        bodyPreview: cleanBody.slice(0, 260),
        verdict,
        riskScore: mergedScore,
        category: String(parsedAi.category || fallbackReport.category).slice(0, 80),
        summary: String(parsedAi.summary || fallbackReport.summary).slice(0, 600),
        redFlags: mergedFlags,
        extractedLinks: heuristics.extractedLinks,
        recommendedActions:
          Array.isArray(parsedAi.recommendedActions) && parsedAi.recommendedActions.length > 0
            ? parsedAi.recommendedActions.map((s: any) => String(s))
            : fallbackReport.recommendedActions,
        replyGuidance: String(parsedAi.replyGuidance || fallbackReport.replyGuidance).slice(0, 400),
        source: 'gemini-ai' as const,
        createdAt: new Date().toISOString(),
      };

      db.emailScans.unshift(report);
      db.emailScans = db.emailScans.slice(0, 120);
      saveDb();
      res.json({ report, heuristics });
    } catch {
      db.emailScans.unshift(fallbackReport);
      db.emailScans = db.emailScans.slice(0, 120);
      saveDb();
      res.json({ report: fallbackReport, heuristics });
    }
  });

  app.delete('/api/ai/email-scanner/:id', authMiddleware, (req: AuthedRequest, res) => {
    const before = db.emailScans.length;
    db.emailScans = db.emailScans.filter(
      (s) => !(s.id === req.params.id && s.userId === req.user!.id),
    );
    if (db.emailScans.length === before) {
      res.status(404).json({ error: 'Email scan report not found or access denied.' });
      return;
    }
    saveDb();
    res.json({ ok: true });
  });

  // Public Success Stories API (filterable by crop and region)
  app.get('/api/success-stories', (req, res) => {
    const cropFilter = String(req.query?.crop ?? '').trim().toLowerCase();
    const regionFilter = String(req.query?.region ?? '').trim().toLowerCase();
    const filtered = db.successStories.filter((story) => {
      const okCrop = !cropFilter || cropFilter === 'all' || story.crop.toLowerCase() === cropFilter;
      const okRegion =
        !regionFilter ||
        regionFilter === 'all' ||
        story.region.toLowerCase() === regionFilter ||
        story.state.toLowerCase() === regionFilter;
      return okCrop && okRegion;
    });
    res.json({ stories: filtered });
  });

  app.post('/api/success-stories', authMiddleware, (req: AuthedRequest, res) => {
    const {
      crop,
      region,
      state,
      district,
      farmSizeAcres,
      title,
      quote,
      farmingPractice,
      aiToolUsed,
      yieldBeforeQtlPerAcre,
      yieldAfterQtlPerAcre,
      incomeChangePct,
      waterSavedPct,
    } = req.body ?? {};

    const cleanTitle = String(title ?? '').trim();
    const cleanQuote = String(quote ?? '').trim();
    const cleanCrop = String(crop ?? '').trim();
    if (cleanTitle.length < 4 || cleanQuote.length < 10 || cleanCrop.length < 2) {
      res.status(400).json({ error: 'Please provide crop, headline title, and your farm outcome quote.' });
      return;
    }

    const beforeYield = Math.max(0.5, Number(yieldBeforeQtlPerAcre) || 10);
    const afterYield = Math.max(0.5, Number(yieldAfterQtlPerAcre) || beforeYield);
    const item: SuccessStoryRecord = {
      id: `story-${Date.now()}`,
      farmerName: req.user!.name,
      farmerPhotoUrl:
        req.user!.photoUrl || '/src/assets/images/farmer_portrait_rajesh_1795518660640.jpg',
      crop: cleanCrop,
      region: String(region || 'North India').trim(),
      state: String(state || req.user!.state || 'Haryana').trim(),
      district: String(district || req.user!.district || 'Karnal').trim(),
      farmSizeAcres: Math.max(0.1, Number(farmSizeAcres) || req.user!.landArea || 2),
      title: cleanTitle,
      quote: cleanQuote,
      farmingPractice: String(farmingPractice || 'Precision Agronomy').trim(),
      aiToolUsed: String(aiToolUsed || 'KISAN SETU Assistant').trim(),
      yieldBeforeQtlPerAcre: beforeYield,
      yieldAfterQtlPerAcre: afterYield,
      incomeChangePct: Math.min(500, Math.max(-50, Number(incomeChangePct) || 0)),
      waterSavedPct: Math.min(100, Math.max(0, Number(waterSavedPct) || 0)),
      year: String(new Date().getFullYear()),
      verifiedSource: `Verified Member · ${req.user!.district}, ${req.user!.state}`,
      verified: true,
      createdByUserId: req.user!.id,
      createdAt: new Date().toISOString(),
    };
    db.successStories.unshift(item);
    saveDb();
    res.json({ item });
  });

  app.post('/api/ai/story-insights', authMiddleware, async (req: AuthedRequest, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    const { crop = 'All', region = 'All', language = 'en', stories = [] } = req.body ?? {};
    const langHint = resolveLanguageName(language);
    const compactStories = Array.isArray(stories)
      ? stories.slice(0, 6).map((s: any) => ({
          crop: s.crop,
          region: `${s.district}, ${s.state}`,
          practice: s.farmingPractice,
          yieldBefore: s.yieldBeforeQtlPerAcre,
          yieldAfter: s.yieldAfterQtlPerAcre,
          incomePct: s.incomeChangePct,
          waterSavedPct: s.waterSavedPct,
        }))
      : [];

    try {
      const { response, model } = await generateWithResilience(ai, (m, useThinking) => ({
        model: m,
        contents: `You are KISAN SETU Agronomy Analyst. Respond clearly in ${langHint} (using bullet points, <= 120 words).
Filter active: Crop=${crop}, Region=${region}.
Verified farmer records: ${JSON.stringify(compactStories)}.
Summarize the top repeatable practices, average productivity gains, and 2 practical next steps a farmer in this crop/region can apply safely.`,
        config: useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : undefined,
      }));
      res.json({
        summary: response.text || 'No insights generated.',
        model,
      });
    } catch (err: any) {
      const info = extractGeminiErrorMessage(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  const httpServer = http.createServer(app);

  // Vite dev middleware or static serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      plugins: hmrDisabled
        ? []
        : [
            {
              name: 'kisansetu-hmr-http-server',
              config() {
                return {
                  server: {
                    hmr: { server: httpServer },
                  },
                };
              },
            },
          ],
      appType: 'spa',
    });

    if (hmrDisabled) {
      app.use('/@vite/client', async (_req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result) {
            next();
            return;
          }
          const patchedCode = result.code.replace(
            'const createWebSocketModuleRunnerTransport = (options) => {',
            'const createWebSocketModuleRunnerTransport = () => ({ async connect() {}, disconnect() {}, send() {} });\nconst _unusedCreateWebSocketModuleRunnerTransport = (options) => {',
          );
          res.status(200).type('application/javascript').send(patchedCode);
        } catch {
          next();
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KISAN SETU server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KISAN SETU server:', err);
  process.exit(1);
});
