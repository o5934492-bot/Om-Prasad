export type IndianLanguage =
  | 'en'
  | 'hi'
  | 'bn'
  | 'mr'
  | 'te'
  | 'ta'
  | 'gu'
  | 'ur'
  | 'kn'
  | 'or'
  | 'ml'
  | 'pa'
  | 'as'
  | 'mai'
  | 'sat'
  | 'ks'
  | 'ne'
  | 'kok'
  | 'sd'
  | 'doi'
  | 'mni'
  | 'brx'
  | 'sa';

export type WorldLanguage =
  | 'es'
  | 'fr'
  | 'ar'
  | 'pt'
  | 'de'
  | 'it'
  | 'ru'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'id'
  | 'ms'
  | 'th'
  | 'vi'
  | 'tr'
  | 'sw'
  | 'fa'
  | 'pl'
  | 'nl'
  | 'uk'
  | 'fil';

export type Language = IndianLanguage | WorldLanguage;

export type ChatLanguage = 'auto' | Language;

export type UserRole = 'farmer' | 'customer' | 'admin';

export type LandUnit = 'acre' | 'hectare' | 'bigha';

export type FarmingMethod = 'conventional' | 'organic' | 'mixed';

export type GrowthStageName =
  | 'Seed'
  | 'Germination'
  | 'Small plant'
  | 'Growing crop'
  | 'Flowering'
  | 'Mature crop'
  | 'Harvest';

export type ExpenseCategory =
  | 'Seeds'
  | 'Fertilizers'
  | 'Pesticides'
  | 'Labour'
  | 'Irrigation'
  | 'Electricity'
  | 'Equipment'
  | 'Transportation'
  | 'Storage'
  | 'Other';

export type AppRoute =
  | 'landing'
  | 'dashboard'
  | 'farm'
  | 'crops'
  | 'doctor'
  | 'assistant'
  | 'ai-talk'
  | 'soil'
  | 'land-map'
  | 'weather'
  | 'irrigation'
  | 'motor-pump'
  | 'fertilizer'
  | 'calendar'
  | 'pests'
  | 'finance'
  | 'mandi'
  | 'marketplace'
  | 'machinery'
  | 'schemes'
  | 'insurance'
  | 'knowledge'
  | 'community'
  | 'tutorials'
  | 'livestock'
  | 'inventory'
  | 'notifications'
  | 'settings'
  | 'admin'
  | 'land-adviser'
  | 'email-scanner';

export interface FarmerProfile {
  id: string;
  email?: string;
  emailVerified?: boolean;
  authProvider?: 'google' | 'apple';
  phone?: string;
  role: UserRole;
  name: string;
  photoUrl?: string;
  farmerPhotoVerified?: boolean;
  farmerPhotoVerifyNote?: string;
  state: string;
  district: string;
  village: string;
  preferredLanguage: Language;
  landArea: number;
  landUnit: LandUnit;
  soilType: string;
  irrigationAvailable: boolean;
  waterSource: string;
  mainCrops: string[];
  experienceYears: number;
  farmingMethod: FarmingMethod;
  onboardingCompleted: boolean;
  createdAt: string;
}

export interface LandParcelPoint {
  lat: number;
  lng: number;
}

export interface LandParcelRecord {
  id: string;
  userId: string;
  name: string;
  surveyNumber?: string;
  cropPlanned?: string;
  points: LandParcelPoint[];
  areaSqMeters: number;
  areaAcres: number;
  areaHectares: number;
  areaBigha: number;
  perimeterMeters: number;
  centroid: LandParcelPoint;
  evidenceId: string;
  createdAt: string;
}

export interface FarmField {
  id: string;
  userId: string;
  name: string;
  area: number;
  unit: LandUnit;
  soilType: string;
  waterSource: string;
  currentCrop: string;
  previousCrop: string;
  sowingDate: string;
  expectedHarvestDays: number;
  gpsCoordinates?: { lat: number; lng: number };
  notes?: string;
}

export type TaskStage =
  | 'Land preparation'
  | 'Seed selection'
  | 'Sowing'
  | 'Germination'
  | 'Irrigation'
  | 'Fertilizer application'
  | 'Pest monitoring'
  | 'Weed management'
  | 'Harvesting'
  | 'Post-harvest management';

export interface FarmTask {
  id: string;
  userId: string;
  title: string;
  crop: string;
  fieldName: string;
  stage: TaskStage;
  dueDate: string;
  completed: boolean;
  reminderEnabled: boolean;
  notes?: string;
  offlinePendingSync?: boolean;
}

export interface ExpenseRecord {
  id: string;
  userId: string;
  category: ExpenseCategory;
  crop: string;
  amount: number;
  date: string;
  notes: string;
}

export interface RevenueRecord {
  id: string;
  userId: string;
  crop: string;
  expectedQuantityQuintals: number;
  expectedPricePerQuintal: number;
  date: string;
  status: 'estimated' | 'realized';
}

export interface SoilRecord {
  id: string;
  userId: string;
  fieldName: string;
  date: string;
  ph: number;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  organicCarbon: number;
  moisturePercent?: number;
  moistureSource?: 'sensor' | 'manual' | 'irrigation-log' | 'estimated';
  texture: string;
  source: 'laboratory' | 'manual';
  notes?: string;
}

export interface IrrigationLog {
  id: string;
  userId: string;
  fieldName: string;
  crop: string;
  date: string;
  method: 'Drip' | 'Sprinkler' | 'Flood' | 'Rainfed';
  durationHours: number;
  waterLitres: number;
  moisturePercent?: number;
  dataSource: 'manual' | 'sensor' | 'estimated';
}

export interface FertilizerRecord {
  id: string;
  userId: string;
  fieldName: string;
  crop: string;
  productName: string;
  type: 'Organic' | 'NPK' | 'Micronutrient' | 'Compost';
  quantityKg: number;
  costInr: number;
  date: string;
}

export interface SeedRecord {
  id: string;
  userId: string;
  crop: string;
  variety: string;
  quantityKg: number;
  supplier: string;
  costInr: number;
  sowingSeason: string;
  treated: boolean;
  date: string;
}

export interface PestRecord {
  id: string;
  userId: string;
  crop: string;
  fieldName: string;
  issueType: 'Pest' | 'Weed';
  symptoms: string;
  managementUsed: string;
  date: string;
}

export interface DiseaseReport {
  id: string;
  userId: string;
  crop: string;
  plantPart: string;
  imageDataUrl?: string;
  healthStatus?: 'Healthy' | 'Mild Stress' | 'Moderate Disease Risk' | 'Severe Outbreak' | 'Inconclusive / Retake Photo';
  severityLevel?: 'None' | 'Low' | 'Moderate' | 'High' | 'Unknown';
  possibleCondition: string;
  confidenceLabel: string;
  symptoms: string[];
  causes: string[];
  organicTreatment?: string[];
  chemicalCareWithPpe?: string[];
  prevention: string[];
  nextSteps: string[];
  requiresExpertVerification: boolean;
  createdAt: string;
  source: 'gemini-vision' | 'error';
}

export interface LivestockRecord {
  id: string;
  userId: string;
  animalType: 'Cattle' | 'Buffalo' | 'Goat' | 'Sheep' | 'Poultry';
  count: number;
  dailyMilkLitres: number;
  lastVaccinationDate: string;
  nextVaccinationDue: string;
  feedNotes: string;
  vetContact: string;
}

export interface InventoryItem {
  id: string;
  userId: string;
  name: string;
  category: 'Seeds' | 'Fertilizer' | 'Pesticide' | 'Tools' | 'Fuel' | 'Harvested Stock';
  quantity: number;
  unit: string;
  reorderThreshold: number;
  unitValueInr: number;
  updatedAt: string;
}

export interface CropSurveyAnswers {
  harvestStatus: 'Ready at Farm / Warehouse' | 'Harvesting This Week';
  moisturePercent: number;
  cultivationMethod: FarmingMethod;
  inspectionAllowed: boolean;
  originDistrict: string;
  directDispatchDays: number;
}

export interface AiSurveyResult {
  passed: boolean;
  riskLevel: 'low' | 'medium' | 'high';
  trustScore: number;
  summary: string;
  flags: string[];
  completedAt: string;
}

export interface CropOrderRecord {
  id: string;
  listingId: string;
  buyerId: string;
  buyerName: string;
  buyerContact: string;
  quantityQuintals: number;
  totalInr: number;
  deliveryMode: 'Farm Gate Pickup' | 'Local Mandi Delivery';
  note: string;
  status: 'Requested' | 'Confirmed';
  createdAt: string;
}

export interface MarketplaceListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerPhotoUrl?: string;
  sellerVerified?: boolean;
  sellerPhone?: string;
  sellerEmail?: string;
  crop: string;
  quantityQuintals: number;
  pricePerQuintal: number;
  qualityGrade: 'Grade A' | 'Grade B' | 'Organic Certified';
  location: string;
  availableFrom: string;
  description: string;
  imageUrl?: string;
  status: 'active' | 'flagged' | 'sold';
  surveyAnswers?: CropSurveyAnswers;
  aiSurvey?: AiSurveyResult;
  orders?: CropOrderRecord[];
  enquiries: {
    id: string;
    buyerName: string;
    buyerLocation: string;
    buyerContact?: string;
    offerPricePerQuintal: number;
    message: string;
    createdAt: string;
  }[];
  createdAt: string;
}

export interface EquipmentListing {
  id: string;
  name: string;
  type: 'Tractor' | 'Rotavator' | 'Plough' | 'Seed Drill' | 'Harvester' | 'Sprayer' | 'Water Pump';
  providerName: string;
  location: string;
  ratePerHourInr: number;
  available: boolean;
}

export interface EquipmentBooking {
  id: string;
  userId: string;
  equipmentId: string;
  equipmentName: string;
  date: string;
  hours: number;
  totalCostInr: number;
  status: 'Requested' | 'Confirmed' | 'Cancelled';
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: 'farmer' | 'verified-expert' | 'admin';
  topic: string;
  title: string;
  body: string;
  imageUrl?: string;
  likes: number;
  likedByCurrentUser?: boolean;
  reported?: boolean;
  comments: {
    id: string;
    authorName: string;
    authorRole: 'farmer' | 'verified-expert' | 'admin';
    text: string;
    createdAt: string;
  }[];
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: 'irrigation' | 'fertilizer' | 'weather' | 'pest' | 'harvest' | 'inventory' | 'marketplace' | 'scheme';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface WeatherForecastDay {
  date: string;
  tempMax: number;
  tempMin: number;
  precipitationProb: number;
  weatherCode: number;
  windSpeedMax: number;
}

export interface WeatherData {
  locationName: string;
  latitude: number;
  longitude: number;
  current: {
    temperature: number;
    humidity: number;
    windSpeed: number;
    windDirection: number;
    weatherCode: number;
    precipitationProb: number;
    isDay: boolean;
  };
  sunrise: string;
  sunset: string;
  hourly: {
    time: string;
    temperature: number;
    precipitationProb: number;
    weatherCode: number;
  }[];
  daily: WeatherForecastDay[];
  source: string;
  fetchedAt: string;
  isCached?: boolean;
}

export interface MandiPriceRow {
  id: string;
  crop: string;
  mandi: string;
  state: string;
  district: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  date: string;
  source: string;
  isReferenceSample: boolean;
  history: { label: string; price: number }[];
}

export interface GovScheme {
  id: string;
  name: string;
  category: 'Income Support' | 'Crop Insurance' | 'Agricultural Loans' | 'Irrigation' | 'Soil Health' | 'Organic Farming' | 'Market Access';
  stateScope: string;
  description: string;
  eligibility: string[];
  benefits: string;
  documents: string[];
  applicationSteps: string[];
  deadlineNote: string;
  officialUrl: string;
  source: string;
  lastVerified: string;
}

export interface CropSuitabilityInput {
  soilType: string;
  ph: number;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  season: 'Kharif' | 'Rabi' | 'Zaid';
  waterAvailability: 'Low' | 'Moderate' | 'High';
  landAreaAcres: number;
  budgetInr: number;
}

export interface CropRecommendationResult {
  crop: string;
  suitabilityScore: number;
  sowingPeriod: string;
  durationDays: number;
  waterNeed: 'Low' | 'Moderate' | 'High';
  soilFit: string;
  estimatedCostInr: number;
  expectedYieldQuintals: string;
  estimatedRevenueRangeInr: string;
  challenges: string[];
  isEstimateLabel: string;
}

export interface LandAdviserReport {
  id: string;
  userId: string;
  imageDataUrl?: string;
  district: string;
  state: string;
  season: 'Kharif' | 'Rabi' | 'Zaid';
  landAreaAcres?: number;
  landConditionSummary: string;
  soilAppearance: string;
  moistureAndDrainage: string;
  recommendedCrops: {
    crop: string;
    suitabilityReason: string;
    waterNeed: string;
    expectedDurationDays: string;
  }[];
  bestCropChoice: {
    crop: string;
    whyBest: string;
    sowingWindow: string;
    careSummary: string;
  };
  landFacingDiseases: {
    diseaseName: string;
    riskLevel: 'Low' | 'Moderate' | 'High';
    triggersOnThisLand: string;
  }[];
  preventionMethods: string[];
  organicMethodsStepByStep: {
    title: string;
    steps: string[];
  }[];
  medicinesAndTreatmentsStepByStep: {
    name: string;
    targetDisease: string;
    ppeNote: string;
    steps: string[];
  }[];
  requiresLabOrKvkCheck: boolean;
  createdAt: string;
  source: 'gemini-vision';
}

export interface SuccessStory {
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

export type PumpControllerType = 'esp32-http' | 'shelly-tasmota' | 'webhook';

export interface PumpDevice {
  id: string;
  userId: string;
  name: string;
  fieldName: string;
  wifiSsid: string;
  controllerType: PumpControllerType;
  endpointUrl: string;
  authToken?: string;
  relayPin: number;
  horsePower: number;
  autoShutoffMinutes: number;
  dryRunCutoffMins: number;
  status: 'idle' | 'running';
  lastStartedAt?: string;
  autoShutoffAt?: string;
  lastDispatchMode?: 'server-http' | 'browser-lan' | 'virtual-relay';
  lastDispatchNote?: string;
  totalRuntimeMinutes: number;
  createdAt: string;
}

export interface PumpRunLog {
  id: string;
  userId: string;
  pumpId: string;
  pumpName: string;
  action: 'start' | 'stop';
  durationMinutes: number;
  estimatedWaterLitres: number;
  dispatchMode: 'server-http' | 'browser-lan' | 'virtual-relay';
  dispatchStatus: string;
  timestamp: string;
}

export interface TutorialChapter {
  id: string;
  title: string;
  durationSec: number;
  imageUrl: string;
  narration: string;
  caption: string;
  keyAction: string;
}

export interface VideoTutorial {
  id: string;
  category: 'Smart Hardware & IoT' | 'Soil & Land' | 'Irrigation & Water' | 'Crop Protection' | 'Direct Market';
  title: string;
  durationLabel: string;
  level: 'Beginner' | 'Practical Guide' | 'Hardware Setup';
  summary: string;
  thumbnailUrl: string;
  stepsChecklist: string[];
  chapters: TutorialChapter[];
  recommendedRoute?: AppRoute;
}

export type EmailScanVerdict = 'Safe' | 'Suspicious' | 'High-Risk Scam';

export type EmailScanCategory =
  | 'Safe Agricultural Notice'
  | 'PM-KISAN / Subsidy Phishing'
  | 'Bank / KCC KYC Fraud'
  | 'Fake Buyer / Advance-Fee Scam'
  | 'Credential / Account Takeover'
  | 'Malware / Dangerous Attachment'
  | 'Spam / Unsolicited Promotion';

export interface EmailScanFlag {
  severity: 'low' | 'medium' | 'high';
  title: string;
  detail: string;
}

export interface EmailScanExtractedLink {
  url: string;
  domain: string;
  risk: 'safe' | 'caution' | 'high';
  reason: string;
}

export interface EmailScanHeuristicResult {
  heuristicScore: number;
  verdictHint: EmailScanVerdict;
  parsedSenderEmail: string;
  parsedReplyTo: string;
  parsedSubject: string;
  extractedLinks: EmailScanExtractedLink[];
  flags: EmailScanFlag[];
}

export interface EmailScanReport {
  id: string;
  userId: string;
  senderName: string;
  senderEmail: string;
  replyTo?: string;
  subject: string;
  bodyPreview: string;
  verdict: EmailScanVerdict;
  riskScore: number;
  category: EmailScanCategory;
  summary: string;
  redFlags: EmailScanFlag[];
  extractedLinks: EmailScanExtractedLink[];
  recommendedActions: string[];
  replyGuidance: string;
  source: 'gemini-ai' | 'heuristic';
  createdAt: string;
}

export type OtpPurpose = 'enquiry' | 'onboarding' | 'marketplace' | 'form';

export interface OtpSendResponse {
  ok: boolean;
  channel: 'email' | 'phone';
  maskedContact: string;
  expiresInSeconds: number;
  emailDispatched: boolean;
  previewOtp?: string;
  message: string;
}

export interface OtpVerifyResponse {
  ok: boolean;
  otpToken: string;
  verifiedContact: string;
  purpose: OtpPurpose;
  expiresInSeconds: number;
}

export interface ContactEnquiryRecord {
  id: string;
  name: string;
  phoneOrEmail: string;
  message: string;
  recipient: string;
  verifiedContact: boolean;
  emailDispatched: boolean;
  deliveryNote: string;
  createdAt: string;
}

