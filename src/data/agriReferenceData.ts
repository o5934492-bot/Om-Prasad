import type { GovScheme, MandiPriceRow } from '../types/agri';

export interface DistrictLocation {
  state: string;
  district: string;
  lat: number;
  lon: number;
}

export const INDIAN_LOCATIONS: DistrictLocation[] = [
  { state: 'Haryana', district: 'Karnal', lat: 29.6857, lon: 76.9905 },
  { state: 'Punjab', district: 'Ludhiana', lat: 30.901, lon: 75.8573 },
  { state: 'Uttar Pradesh', district: 'Meerut', lat: 28.9845, lon: 77.7064 },
  { state: 'Uttar Pradesh', district: 'Varanasi', lat: 25.3176, lon: 82.9739 },
  { state: 'Maharashtra', district: 'Nashik', lat: 19.9975, lon: 73.7898 },
  { state: 'Maharashtra', district: 'Nagpur', lat: 21.1458, lon: 79.0882 },
  { state: 'Madhya Pradesh', district: 'Indore', lat: 22.7196, lon: 75.8577 },
  { state: 'West Bengal', district: 'Bardhaman', lat: 23.2324, lon: 87.8615 },
  { state: 'West Bengal', district: 'Nadia', lat: 23.471, lon: 88.5565 },
  { state: 'Gujarat', district: 'Rajkot', lat: 22.3039, lon: 70.8022 },
  { state: 'Rajasthan', district: 'Kota', lat: 25.2138, lon: 75.8648 },
  { state: 'Karnataka', district: 'Mandya', lat: 12.5218, lon: 76.8951 },
  { state: 'Tamil Nadu', district: 'Thanjavur', lat: 10.787, lon: 79.1378 },
  { state: 'Bihar', district: 'Patna', lat: 25.5941, lon: 85.1376 },
  { state: 'Andhra Pradesh', district: 'Guntur', lat: 16.3067, lon: 80.4365 },
];

export const VERIFIED_GOV_SCHEMES: GovScheme[] = [
  {
    id: 'pm-kisan',
    name: 'PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)',
    category: 'Income Support',
    stateScope: 'All India',
    description:
      'Direct income support scheme transferring ₹6,000 per year in three equal four-monthly instalments directly into the bank accounts of eligible landholding farmer families.',
    eligibility: [
      'Cultivable landholding farmer families as per state land records',
      'Valid Aadhaar linked to an active bank account (DBT enabled)',
      'Exclusion criteria apply for institutional landholders and income taxpayers',
    ],
    benefits: '₹6,000 per year (₹2,000 every 4 months) via Direct Benefit Transfer, subject to e-KYC and state verification.',
    documents: ['Aadhaar Card', 'Landholding Papers (Khatauni/RoR)', 'Bank Passbook with IFSC', 'Active Mobile Number'],
    applicationSteps: [
      'Visit official pmkisan.gov.in portal or nearest Common Service Centre (CSC).',
      'Complete Aadhaar e-KYC and New Farmer Registration.',
      'Submit land record details for District/State nodal verification.',
    ],
    deadlineNote: 'Continuous rolling registration; e-KYC required before instalment release.',
    officialUrl: 'https://pmkisan.gov.in',
    source: 'Ministry of Agriculture & Farmers Welfare, Govt. of India',
    lastVerified: '2026-10-15',
  },
  {
    id: 'pmfby',
    name: 'PMFBY (Pradhan Mantri Fasal Bima Yojana)',
    category: 'Crop Insurance',
    stateScope: 'All Participating States',
    description:
      'Crop yield insurance providing financial support to farmers suffering crop loss or damage from unforeseen natural perils, localized calamities, and post-harvest losses.',
    eligibility: [
      'All farmers including sharecroppers and tenant farmers growing notified crops in notified areas',
      'Available for both loanee (optional opt-out) and non-loanee farmers',
    ],
    benefits: 'Uniform maximum farmer premium: 2% for Kharif, 1.5% for Rabi, and 5% for commercial/horticultural crops; remaining actuarial premium subsidized by Government.',
    documents: ['Aadhaar Card', 'Bank Account Details', 'Land Possession / Tenancy Certificate', 'Sowing Declaration'],
    applicationSteps: [
      'Apply online at pmfby.gov.in, via bank branch, or CSC before seasonal cut-off date.',
      'Upload sowing certificate and pay farmer share of premium.',
      'Report localized crop damage within 72 hours via Krishi Rakshak helpline (14447) or Crop Insurance App.',
    ],
    deadlineNote: 'Seasonal cut-off dates notified by each State Government (typically July for Kharif, Dec for Rabi).',
    officialUrl: 'https://pmfby.gov.in',
    source: 'Department of Agriculture & Farmers Welfare (PMFBY Portal)',
    lastVerified: '2026-10-15',
  },
  {
    id: 'kcc',
    name: 'Kisan Credit Card (KCC) & Modified Interest Subvention',
    category: 'Agricultural Loans',
    stateScope: 'All India',
    description:
      'Short-term revolving credit facility for farmers to meet cultivation expenses, post-harvest needs, and allied livestock/fisheries working capital.',
    eligibility: [
      'Owner cultivators, tenant farmers, oral lessees, and SHG/JLG farmer groups',
      'Animal husbandry and fisheries farmers for working capital',
    ],
    benefits: 'Short-term crop loans up to ₹3 lakh with interest subvention (effective 4% p.a. on prompt repayment as per prevailing RBI/Govt guidelines).',
    documents: ['KYC (Aadhaar, PAN/Voter ID)', 'Land Records', 'Passport Photos', 'Cropping Pattern Declaration'],
    applicationSteps: [
      'Submit KCC application at nearest Commercial Bank, RRB, or Cooperative Bank.',
      'Verify landholding and scale of finance assessment.',
      'Receive RuPay KCC debit card linked to revolving credit limit.',
    ],
    deadlineNote: 'Open year-round through banks and JanSamarth portal.',
    officialUrl: 'https://www.jansamarth.in',
    source: 'NABARD / Ministry of Finance / RBI Guidelines',
    lastVerified: '2026-10-10',
  },
  {
    id: 'soil-health-card',
    name: 'Soil Health Card (SHC) Scheme',
    category: 'Soil Health',
    stateScope: 'All India',
    description:
      'Provides farmers with a periodic Soil Health Card assessing 12 soil parameters (N, P, K, S, micronutrients, pH, EC, OC) and crop-wise fertilizer dosage advisories.',
    eligibility: ['All farmers across India through State Agriculture Departments and Krishi Vigyan Kendras (KVKs)'],
    benefits: 'Free or subsidized soil sample analysis and balanced nutrient recommendation card.',
    documents: ['Farmer Name & Aadhaar', 'Field Khasra/Survey Number', 'Mobile Number'],
    applicationSteps: [
      'Contact local Village Agriculture Worker, KVK, or soil testing lab.',
      'Submit representative composite soil sample from your plot.',
      'Download your Soil Health Card online using registered mobile/sample ID.',
    ],
    deadlineNote: 'Available throughout Kharif and Rabi pre-sowing windows.',
    officialUrl: 'https://soilhealth.dac.gov.in',
    source: 'Department of Agriculture & Farmers Welfare',
    lastVerified: '2026-10-12',
  },
  {
    id: 'pmksy-pdmc',
    name: 'PMKSY — Per Drop More Crop (Micro Irrigation)',
    category: 'Irrigation',
    stateScope: 'All India (State-Implemented)',
    description:
      'Financial assistance for installing drip and sprinkler irrigation systems to enhance farm water-use efficiency and reduce pumping energy costs.',
    eligibility: [
      'Farmers with valid land records and assured water source',
      'Small & marginal farmers receive higher subsidy tier as per state norms',
    ],
    benefits: 'Capital subsidy on approved drip/sprinkler equipment (typically 45%–55% under central norms, plus state top-ups where applicable).',
    documents: ['Aadhaar Card', 'Land Record (RoR)', 'Bank Passbook', 'Quotation from Registered Micro-Irrigation Vendor'],
    applicationSteps: [
      'Register on your State Agriculture / Horticulture DBT portal.',
      'Select an empanelled micro-irrigation supplier and submit field layout.',
      'Complete physical inspection after installation for subsidy disbursement.',
    ],
    deadlineNote: 'Subject to annual district target allocation.',
    officialUrl: 'https://pmksy.gov.in',
    source: 'Ministry of Agriculture & Farmers Welfare',
    lastVerified: '2026-10-08',
  },
  {
    id: 'pkvy',
    name: 'PKVY (Paramparagat Krishi Vikas Yojana)',
    category: 'Organic Farming',
    stateScope: 'All India (Cluster-based)',
    description:
      'Promotes cluster-based organic farming with PGS-India certification, bio-input support, and direct marketing assistance.',
    eligibility: ['Farmers forming a contiguous cluster of 20 hectares or as notified by State nodal agency'],
    benefits: 'Cluster support for organic inputs, PGS certification, and residue-free produce branding over a 3-year cycle.',
    documents: ['Aadhaar Card', 'Land Record', 'Cluster Membership Consent', 'Bank Details'],
    applicationSteps: [
      'Join or form a farmer cluster with your District Agriculture Officer / Regional Council.',
      'Enroll on the PGS-India portal.',
      'Follow organic package of practices across the 3-year conversion period.',
    ],
    deadlineNote: 'Cluster intake announced by State Agriculture Departments.',
    officialUrl: 'https://pgsindia-ncof.gov.in',
    source: 'National Centre for Organic and Natural Farming',
    lastVerified: '2026-10-05',
  },
];

// Clearly marked Reference MSP / Sample Snapshot (NOT disguised as live Agmarknet feed)
export const REFERENCE_MANDI_PRICES: MandiPriceRow[] = [
  {
    id: 'm1',
    crop: 'Wheat',
    mandi: 'Karnal Grain Market',
    state: 'Haryana',
    district: 'Karnal',
    minPrice: 2260,
    maxPrice: 2450,
    modalPrice: 2340,
    date: 'Reference MSP & Sample Snapshot',
    source: 'CACP MSP Reference + Sample Mandi Benchmark (Configure Data.gov.in API for live daily arrivals)',
    isReferenceSample: true,
    history: [
      { label: 'Jul', price: 2240 },
      { label: 'Aug', price: 2265 },
      { label: 'Sep', price: 2290 },
      { label: 'Oct', price: 2315 },
      { label: 'Nov', price: 2340 },
    ],
  },
  {
    id: 'm2',
    crop: 'Wheat (Sharbati)',
    mandi: 'Khanna Mandi',
    state: 'Punjab',
    district: 'Ludhiana',
    minPrice: 2550,
    maxPrice: 3100,
    modalPrice: 2820,
    date: 'Reference MSP & Sample Snapshot',
    source: 'Sample Premium Wheat Mandi Benchmark',
    isReferenceSample: true,
    history: [
      { label: 'Jul', price: 2650 },
      { label: 'Aug', price: 2700 },
      { label: 'Sep', price: 2740 },
      { label: 'Oct', price: 2790 },
      { label: 'Nov', price: 2820 },
    ],
  },
  {
    id: 'm3',
    crop: 'Basmati Rice (1121)',
    mandi: 'Taraori Grain Market',
    state: 'Haryana',
    district: 'Karnal',
    minPrice: 3450,
    maxPrice: 4300,
    modalPrice: 3890,
    date: 'Reference Sample Snapshot',
    source: 'Sample Basmati Mandi Benchmark',
    isReferenceSample: true,
    history: [
      { label: 'Jul', price: 3600 },
      { label: 'Aug', price: 3690 },
      { label: 'Sep', price: 3760 },
      { label: 'Oct', price: 3840 },
      { label: 'Nov', price: 3890 },
    ],
  },
  {
    id: 'm4',
    crop: 'Rice (Paddy Common)',
    mandi: 'Bardhaman APMC',
    state: 'West Bengal',
    district: 'Bardhaman',
    minPrice: 2220,
    maxPrice: 2380,
    modalPrice: 2300,
    date: 'Reference MSP & Sample Snapshot',
    source: 'CACP MSP Reference + Sample Mandi Benchmark',
    isReferenceSample: true,
    history: [
      { label: 'Jul', price: 2180 },
      { label: 'Aug', price: 2210 },
      { label: 'Sep', price: 2245 },
      { label: 'Oct', price: 2280 },
      { label: 'Nov', price: 2300 },
    ],
  },
  {
    id: 'm5',
    crop: 'Mustard',
    mandi: 'Kota Bhama Shah Mandi',
    state: 'Rajasthan',
    district: 'Kota',
    minPrice: 5350,
    maxPrice: 5790,
    modalPrice: 5620,
    date: 'Reference MSP & Sample Snapshot',
    source: 'CACP MSP Reference + Sample Mandi Benchmark',
    isReferenceSample: true,
    history: [
      { label: 'Jul', price: 5320 },
      { label: 'Aug', price: 5410 },
      { label: 'Sep', price: 5490 },
      { label: 'Oct', price: 5560 },
      { label: 'Nov', price: 5620 },
    ],
  },
  {
    id: 'm6',
    crop: 'Onion',
    mandi: 'Lasalgaon APMC',
    state: 'Maharashtra',
    district: 'Nashik',
    minPrice: 1850,
    maxPrice: 2850,
    modalPrice: 2420,
    date: 'Reference Sample Snapshot',
    source: 'Sample Mandi Benchmark (Configure Data.gov.in API for live daily arrivals)',
    isReferenceSample: true,
    history: [
      { label: 'Jul', price: 1950 },
      { label: 'Aug', price: 2100 },
      { label: 'Sep', price: 2380 },
      { label: 'Oct', price: 2540 },
      { label: 'Nov', price: 2420 },
    ],
  },
  {
    id: 'm7',
    crop: 'Chickpea (Chana)',
    mandi: 'Indore Krishi Upaj Mandi',
    state: 'Madhya Pradesh',
    district: 'Indore',
    minPrice: 5200,
    maxPrice: 5650,
    modalPrice: 5440,
    date: 'Reference MSP & Sample Snapshot',
    source: 'CACP MSP Reference + Sample Mandi Benchmark',
    isReferenceSample: true,
    history: [
      { label: 'Jul', price: 5150 },
      { label: 'Aug', price: 5220 },
      { label: 'Sep', price: 5310 },
      { label: 'Oct', price: 5390 },
      { label: 'Nov', price: 5440 },
    ],
  },
  {
    id: 'm8',
    crop: 'Turmeric (Finger / Powder)',
    mandi: 'Nizamabad / Erode Benchmark',
    state: 'Tamil Nadu',
    district: 'Erode',
    minPrice: 7800,
    maxPrice: 10400,
    modalPrice: 8950,
    date: 'Reference Sample Snapshot',
    source: 'Sample Spice Mandi Benchmark',
    isReferenceSample: true,
    history: [
      { label: 'Jul', price: 8200 },
      { label: 'Aug', price: 8450 },
      { label: 'Sep', price: 8650 },
      { label: 'Oct', price: 8820 },
      { label: 'Nov', price: 8950 },
    ],
  },
  {
    id: 'm9',
    crop: 'Maize',
    mandi: 'Davangere / Gulabbagh',
    state: 'Bihar',
    district: 'Patna',
    minPrice: 2050,
    maxPrice: 2420,
    modalPrice: 2225,
    date: 'Reference MSP & Sample Snapshot',
    source: 'CACP MSP Reference + Sample Mandi Benchmark',
    isReferenceSample: true,
    history: [
      { label: 'Jul', price: 2100 },
      { label: 'Aug', price: 2140 },
      { label: 'Sep', price: 2170 },
      { label: 'Oct', price: 2200 },
      { label: 'Nov', price: 2225 },
    ],
  },
  {
    id: 'm10',
    crop: 'Cotton',
    mandi: 'Rajkot APMC',
    state: 'Gujarat',
    district: 'Rajkot',
    minPrice: 6750,
    maxPrice: 7600,
    modalPrice: 7121,
    date: 'Reference MSP & Sample Snapshot',
    source: 'CACP MSP Reference + Sample Mandi Benchmark',
    isReferenceSample: true,
    history: [
      { label: 'Jul', price: 6850 },
      { label: 'Aug', price: 6940 },
      { label: 'Sep', price: 7020 },
      { label: 'Oct', price: 7080 },
      { label: 'Nov', price: 7121 },
    ],
  },
];

export interface KnowledgeGuide {
  id: string;
  category:
    | 'Beginner Farming'
    | 'Soil Management'
    | 'Water Conservation'
    | 'Pest Management'
    | 'Organic Agriculture'
    | 'Modern Farming'
    | 'Post-Harvest';
  title: string;
  readTime: string;
  summary: string;
  imageUrl: string;
  steps: string[];
  faqs: { q: string; a: string }[];
}

export const KNOWLEDGE_GUIDES: KnowledgeGuide[] = [
  {
    id: 'guide-soil-sampling',
    category: 'Soil Management',
    title: 'How to Collect an Accurate Composite Soil Sample Before Sowing',
    readTime: '4 min read',
    summary:
      'Good fertilizer decisions begin with representative lab soil testing rather than guesswork. Follow this 5-step field sampling pattern.',
    imageUrl: '/src/assets/images/farmer_agritech_tablet_1795511551475.jpg',
    steps: [
      'Divide your field into uniform zones based on soil color, slope, and previous crop.',
      'Walk in a zig-zag pattern and collect 8–10 V-shaped core samples from 15 cm (6 inches) root depth.',
      'Avoid bunds, manure heaps, wet channels, and recently fertilized bands.',
      'Mix all subsamples cleanly in a plastic bucket, shade-dry on clean paper, and pack ~500g in a labeled cloth bag.',
      'Submit to your nearest District Soil Testing Lab or Krishi Vigyan Kendra (KVK) and log the report in KISAN SETU Soil Health.',
    ],
    faqs: [
      {
        q: 'Can a smartphone camera measure soil NPK?',
        a: 'No. Standard phone cameras cannot measure chemical Nitrogen, Phosphorus, or Potassium. Always rely on an accredited lab Soil Health Card or calibrated soil sensor.',
      },
    ],
  },
  {
    id: 'guide-drip-irrigation',
    category: 'Water Conservation',
    title: 'Precision Drip Irrigation Scheduling for Vegetables and Row Crops',
    readTime: '5 min read',
    summary:
      'Delivering water directly to the active root zone cuts evaporation losses by 30–50% while lowering weed pressure between rows.',
    imageUrl: '/src/assets/images/smart_irrigation_field_1795511550127.jpg',
    steps: [
      'Check emitter discharge uniformity (litres per hour) across the lateral lines every 2 weeks.',
      'Run the system early morning or late afternoon to minimize canopy evaporation.',
      'Flush sub-main and lateral end caps every 15 days to clear silt and algae buildup.',
      'Pair drip cycles with local rainfall probability so you skip watering ahead of expected rain.',
    ],
    faqs: [
      {
        q: 'How do I check moisture manually without a sensor?',
        a: 'Take a handful of soil from 10–15 cm depth. If it forms a loose ball that crumbles slightly when tapped, moisture is adequate for most loamy crops.',
      },
    ],
  },
  {
    id: 'guide-ipm',
    category: 'Pest Management',
    title: 'Integrated Pest Management (IPM): Scouting Before Spraying',
    readTime: '5 min read',
    summary:
      'Prevent pest resistance and reduce input costs by combining cultural, mechanical, biological, and label-compliant chemical controls.',
    imageUrl: '/src/assets/images/crop_doctor_leaf_1795511548973.jpg',
    steps: [
      'Scout 20 random plants per acre twice weekly, checking leaf undersides and growing tips.',
      'Install yellow sticky traps for whiteflies/aphids and pheromone traps for borers at economic threshold monitoring density.',
      'Protect beneficial insects like ladybird beetles and Trichogramma wasps by avoiding broad-spectrum sprays early in the season.',
      'When spraying is necessary, wear PPE (gloves, mask, goggles), check wind speed, and obey pre-harvest interval (PHI) labels.',
    ],
    faqs: [
      {
        q: 'Should I spray immediately when I spot a single insect?',
        a: 'No. Spray only when pest numbers cross the Economic Threshold Level (ETL) advised by your local KVK or agronomist.',
      },
    ],
  },
  {
    id: 'guide-post-harvest',
    category: 'Post-Harvest',
    title: 'Safe Grain Drying, Moisture Testing, and Hermetic Storage',
    readTime: '4 min read',
    summary:
      'Reducing post-harvest spoilage preserves grain weight, prevents aflatoxin fungus, and lets farmers sell when mandi demand improves.',
    imageUrl: '/src/assets/images/harvest_grain_produce_1795511550483.jpg',
    steps: [
      'Dry harvested wheat and paddy on clean tarpaulins until grain moisture drops below 12% for safe storage.',
      'Clean broken grains, chaff, and weed seeds before bagging to discourage storage weevils.',
      'Stack gunny or hermetic bags on wooden pallets at least 15 cm off the floor and away from damp walls.',
      'Compare nearby mandi modal prices in KISAN SETU before dispatching transport.',
    ],
    faqs: [
      {
        q: 'How can I tell if grain is dry enough without a meter?',
        a: 'The traditional tooth-bite test (grain cracks cleanly with a sharp snap rather than denting) gives a rough cue, though a handheld moisture meter is recommended for bulk storage.',
      },
    ],
  },
];

export const GENERATED_IMAGES = {
  heroFarmland: '/src/assets/images/hero_indian_farmland_1795511550110.jpg',
  soilToSuccessRealistic: '/src/assets/images/soil_to_success_realistic_1796119770572.jpg',
  cropLeaf: '/src/assets/images/crop_doctor_leaf_1795511548973.jpg',
  smartIrrigation: '/src/assets/images/smart_irrigation_field_1795511550127.jpg',
  harvestProduce: '/src/assets/images/harvest_grain_produce_1795511550483.jpg',
  farmerTablet: '/src/assets/images/farmer_agritech_tablet_1795511551475.jpg',
  tutorialWifiPump: '/src/assets/images/tutorial_wifi_pump_1796119770399.jpg',
  tutorialNurseryCare: '/src/assets/images/tutorial_nursery_care_1796119770288.jpg',
  tutorialMarketGrading: '/src/assets/images/tutorial_market_grading_1796119770193.jpg',
};

export const AGRITECH_VIDEO_TUTORIALS: import('../types/agri').VideoTutorial[] = [
  {
    id: 'tut-wifi-motor-pump',
    category: 'Smart Hardware & IoT',
    title: 'How to Connect & Control Your Farm Motor Pump Over Wi-Fi',
    durationLabel: '4m 20s',
    level: 'Hardware Setup',
    summary:
      'Complete wiring, ESP32/Wi-Fi smart starter pairing, IP setup, dry-run timer safety, and live remote Start/Stop control from KISAN SETU.',
    thumbnailUrl: GENERATED_IMAGES.tutorialWifiPump,
    recommendedRoute: 'motor-pump',
    stepsChecklist: [
      'Connect a 30A contactor starter coil through an opto-isolated Wi-Fi relay (ESP32, NodeMCU, or Shelly).',
      'Join your farm JioFiber, BharatFiber, or mobile hotspot Wi-Fi on the 2.4 GHz band.',
      'Open Wi-Fi Motor Pump in KISAN SETU, enter your pump IP or HTTPS tunnel URL, and verify connection.',
      'Set your auto-shutoff timer (e.g., 30 minutes) and tap Start Motor remotely from any field.',
    ],
    chapters: [
      {
        id: 'ch-pump-1',
        title: '1. Starter Box & Contactor Wiring Safety',
        durationSec: 12,
        imageUrl: GENERATED_IMAGES.tutorialWifiPump,
        narration:
          'Mount your weatherproof IP65 Wi-Fi smart relay box next to the pump starter panel. Never switch a 3-horsepower or 5-horsepower AC motor directly through a tiny microcontroller pin; wire the GPIO relay to trigger your heavy-duty 30-amp contactor coil safely.',
        caption: 'Use an opto-isolated relay driving your existing 30A/40A pump starter contactor.',
        keyAction: 'Verify MCB off before wiring relay terminals.',
      },
      {
        id: 'ch-pump-2',
        title: '2. Connecting Controller to Farm 2.4 GHz Wi-Fi',
        durationSec: 12,
        imageUrl: GENERATED_IMAGES.smartIrrigation,
        narration:
          'Flash our ready ESP32 Arduino sketch with your Wi-Fi SSID and password, or pair your Shelly smart relay. Check the Serial Monitor or router device list for the local IP address such as 192.168.1.55.',
        caption: 'Pair ESP32 or Shelly switch on 2.4 GHz farm Wi-Fi and note the assigned IP.',
        keyAction: 'Copy IPv4 address (e.g. http://192.168.1.55).',
      },
      {
        id: 'ch-pump-3',
        title: '3. Pairing & Live Remote Start/Stop with Auto-Timer',
        durationSec: 12,
        imageUrl: GENERATED_IMAGES.farmerTablet,
        narration:
          'Open the Wi-Fi Motor Pump tab in KISAN SETU, register your pump details and auto-shutoff minutes, and tap Start Motor. Live water discharge estimates and countdown timers protect your borewell against over-pumping.',
        caption: 'Start, stop, and monitor estimated litres pumped directly from KISAN SETU.',
        keyAction: 'Test a 2-minute shutoff safety cycle first.',
      },
    ],
  },
  {
    id: 'tut-land-soil-analysis',
    category: 'Soil & Land',
    title: 'Using AI Land Adviser & GPS Field Mapping Before Sowing',
    durationLabel: '3m 45s',
    level: 'Practical Guide',
    summary:
      'Capture a clear daylight soil photo for AI crop suitability & disease risk grading, then walk or mark your parcel boundary on satellite map to export evidence.',
    thumbnailUrl: GENERATED_IMAGES.soilToSuccessRealistic,
    recommendedRoute: 'land-adviser',
    stepsChecklist: [
      'Photograph bare topsoil under bright morning daylight without harsh shadows.',
      'Upload to AI Land Adviser to compare top crops, expected soil diseases, and organic remedies.',
      'Open Land Map & Evidence to trace field corners and download an area-certified evidence image.',
    ],
    chapters: [
      {
        id: 'ch-land-1',
        title: '1. Daylight Topsoil Photo Capture',
        durationSec: 11,
        imageUrl: GENERATED_IMAGES.soilToSuccessRealistic,
        narration:
          'Take a clear horizontal photograph showing soil texture, ridge moisture, and drainage slope so AI Land Adviser can diagnose compaction, salinity crusting, or fungal dampness risks.',
        caption: 'Clear morning sunlight shows true soil crumb structure and moisture balance.',
        keyAction: 'Upload photo in AI Land Adviser.',
      },
      {
        id: 'ch-land-2',
        title: '2. Tracing Satellite Land Boundaries for Evidence',
        durationSec: 11,
        imageUrl: GENERATED_IMAGES.farmerTablet,
        narration:
          'Pin all corners of your field on the interactive Google satellite map to compute exact acres, hectares, and bigha area, then download the stamped evidence card for KCC or Fasal Bima records.',
        caption: 'Download GPS-verified parcel boundary evidence in one click.',
        keyAction: 'Save parcel image under Land Map & Evidence.',
      },
    ],
  },
  {
    id: 'tut-drip-conservation',
    category: 'Irrigation & Water',
    title: 'Precision Drip Lateral Maintenance & Rain-Smart Scheduling',
    durationLabel: '3m 15s',
    level: 'Beginner',
    summary:
      'Stop emitter clogging, synchronize watering with Open-Meteo rain forecasts, and pair drip valves with Wi-Fi pump timers.',
    thumbnailUrl: GENERATED_IMAGES.smartIrrigation,
    recommendedRoute: 'irrigation',
    stepsChecklist: [
      'Flush main and sub-main end caps every 15 days until clear water runs out.',
      'Check 7-day rain probability before turning on borewell pumps.',
      'Schedule irrigation early morning or dusk to reduce 35–50% evaporation loss.',
    ],
    chapters: [
      {
        id: 'ch-drip-1',
        title: '1. Checking Emitter Flow & Flushing Silt',
        durationSec: 10,
        imageUrl: GENERATED_IMAGES.smartIrrigation,
        narration:
          'Open lateral end-caps for two minutes every fortnight to flush silt and algae deposits, keeping root-zone moisture uniform across every row.',
        caption: 'Uniform emitter pressure ensures balanced root growth and zero fertilizer waste.',
        keyAction: 'Inspect screen filter pressure gauge weekly.',
      },
      {
        id: 'ch-drip-2',
        title: '2. Rain Delay & Automated Pump Cutoffs',
        durationSec: 10,
        imageUrl: GENERATED_IMAGES.tutorialWifiPump,
        narration:
          'When KISAN SETU weather shows over 55 percent rain probability, pause scheduled irrigation cycles and keep pump timers conservative.',
        caption: 'Combine Open-Meteo rain checks with automated pump timers.',
        keyAction: 'Check Weather tab prior to pump activation.',
      },
    ],
  },
  {
    id: 'tut-nursery-ipm',
    category: 'Crop Protection',
    title: 'Protected Seedling Nursery Care & Early Leaf Disease Scanning',
    durationLabel: '4m 05s',
    level: 'Practical Guide',
    summary:
      'Raise healthy disease-free vegetable seedlings under shade nets and scan suspicious spots instantly using AI Crop Doctor.',
    thumbnailUrl: GENERATED_IMAGES.tutorialNurseryCare,
    recommendedRoute: 'doctor',
    stepsChecklist: [
      'Use Trichoderma-enriched cocopeat or raised solarized soil beds to block damping-off.',
      'Water gently with micro-mist nozzles in the morning so foliage dries before nightfall.',
      'Scan any leaf yellowing or lesions in AI Crop Doctor for fast organic and safe chemical plans.',
    ],
    chapters: [
      {
        id: 'ch-nurs-1',
        title: '1. Raised Shade-Net Nursery Management',
        durationSec: 12,
        imageUrl: GENERATED_IMAGES.tutorialNurseryCare,
        narration:
          'Shade nets protect delicate seedlings from heat scorch and virus-carrying whiteflies, reducing crop loss right from week one.',
        caption: 'Morning misting keeps nursery leaves dry overnight and blocks fungal blight.',
        keyAction: 'Inspect leaf undersides every 48 hours.',
      },
      {
        id: 'ch-nurs-2',
        title: '2. Fast AI Crop Doctor Symptom Scanning',
        durationSec: 12,
        imageUrl: GENERATED_IMAGES.cropLeaf,
        narration:
          'Hold your camera steady 15 centimetres above an affected leaf and scan in AI Crop Doctor to receive structured causes, neem or bio-fungicide ratios, and prevention steps.',
        caption: 'Close-up leaf photos yield accurate, fast organic & preventive treatment steps.',
        keyAction: 'Scan suspect leaf in AI Crop Doctor.',
      },
    ],
  },
  {
    id: 'tut-direct-market-anti-scam',
    category: 'Direct Market',
    title: 'Pricing Crops Smartly & Passing Anti-Scam Verification on Market',
    durationLabel: '3m 50s',
    level: 'Beginner',
    summary:
      'Benchmark your harvest against regional mandi modal rates, upload real farmer identity portraits, and pass the mandatory AI Anti-Scam Crop Survey.',
    thumbnailUrl: GENERATED_IMAGES.tutorialMarketGrading,
    recommendedRoute: 'marketplace',
    stepsChecklist: [
      'Clean and sun-dry wheat/paddy below 12% moisture and photograph in clean trays or sacks.',
      'Compare asking rate against Mandi Modal Price benchmarks inside Market.',
      'Complete the 6-point AI Anti-Scam Survey honestly with inspection permission enabled.',
    ],
    chapters: [
      {
        id: 'ch-mkt-1',
        title: '1. Grain Cleaning, Moisture & Fair Price Analysis',
        durationSec: 11,
        imageUrl: GENERATED_IMAGES.tutorialMarketGrading,
        narration:
          'Clean, graded grain with verified moisture below 12 percent earns competitive or premium rates above local mandi modal benchmarks when sold directly to buyers.',
        caption: 'Use live price band guidance to avoid underpricing or buyer hesitation.',
        keyAction: 'Compare asking price against Mandi Modal.',
      },
      {
        id: 'ch-mkt-2',
        title: '2. Farmer Photo Verification & AI Survey Gate',
        durationSec: 11,
        imageUrl: GENERATED_IMAGES.harvestProduce,
        narration:
          'Every seller uploads a genuine farmer portrait and completes the AI anti-scam survey confirming harvest readiness and sample inspection — protecting both real farmers and buyers.',
        caption: 'Verified farmer identity + AI survey builds 100% direct buyer trust.',
        keyAction: 'Complete AI Survey in Market > Sell Crop.',
      },
    ],
  },
];

export const FARMER_PORTRAIT_IMAGES = {
  rajesh: '/src/assets/images/farmer_portrait_rajesh_1795518660640.jpg',
  sunita: '/src/assets/images/farmer_portrait_sunita_1795518661047.jpg',
  harpreet: '/src/assets/images/farmer_portrait_harpreet_1795518660658.jpg',
};

export const BRAND_LOGO_URL =
  '/assets/aistudio/35rOjc6RVN9cK2kdhCzs1FKhQOoF46S9_d1Vcp7cSR1M9X9lF55wUxOinT2NORZGCJDf-wbfUpcF2Xs-HYMz1YEmiCHRLepblOd8j8WUjsrvOcIBoKo4JAW5mDz6scf66BMy4RPBP6C8OwzRQvm7KUhDuch1Y9wEbzaD7eA9UVZ9xfJyYAWv20Vg95-5VrHm_ba23f1d0.jpeg';
