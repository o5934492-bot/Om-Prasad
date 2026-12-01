import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Bot,
  Camera,
  CloudSun,
  Sprout,
  Droplets,
  Wallet,
  TrendingUp,
  Landmark,
  BookOpen,
  ChevronDown,
  Menu,
  X,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Globe,
  Compass,
  Video,
  Wifi,
  Award,
  Sparkles,
  Lock,
  MailCheck,
  Mail,
} from 'lucide-react';
import type { Language, MandiPriceRow, WeatherData } from '../../types/agri';
import { getTranslations } from '../../data/translations';
import { LanguageOptGroups } from '../common/LanguageOptGroups';
import {
  GENERATED_IMAGES,
  KNOWLEDGE_GUIDES,
  REFERENCE_MANDI_PRICES,
  VERIFIED_GOV_SCHEMES,
} from '../../data/agriReferenceData';
import { AnimatedLogo } from '../animations/AnimatedLogo';
import { HeroAnimation } from '../animations/HeroAnimation';
import { ScrollReveal } from '../animations/ScrollReveal';
import { AnimatedCard } from '../animations/AnimatedCard';
import { CropGrowthTimeline } from '../animations/CropGrowthTimeline';
import { WeatherAnimation } from '../animations/WeatherAnimation';
import { FloatingLeaves } from '../animations/FloatingLeaves';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { FormOtpVerification } from '../common/FormOtpVerification';
import { apiFetch } from '../../utils/apiClient';

interface LandingPageProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  weather: WeatherData | null;
  isAuthenticated: boolean;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onGoToDashboard: () => void;
  onOpenMarket?: () => void;
  onOpenLandAdviser?: () => void;
  onOpenTutorials?: () => void;
  onOpenKnowledge?: () => void;
  onOpenEmailScanner?: () => void;
}

const FAQS = [
  {
    q: 'Does KISAN SETU fabricate crop disease diagnoses or mandi prices when offline?',
    a: 'No. AI Crop Doctor only displays structured clinical analysis returned by the connected Gemini vision model, and Mandi Intelligence clearly distinguishes reference MSP benchmarks from live market feeds. Cached offline records are always labeled with their last-updated timestamp.',
  },
  {
    q: 'Which languages does KISAN SETU support?',
    a: 'KISAN SETU lets every farmer and buyer select from all 22 Eighth Schedule Indian languages plus English and 21 worldwide languages (44 selectable languages, mandatory at sign-in), while Krishi Guru Aarav and our AI Assistant detect and answer fluently in any language.',
  },
  {
    q: 'How does KISAN SETU stop marketplace scammers and phishing emails?',
    a: 'Every crop seller and buyer must sign in with a verified Google or Apple account (demo accounts, random names, and disposable emails are blocked), farmers verify a live identity portrait, form submissions require 6-digit OTP verification, and our AI Email Scam Scanner inspects suspicious PM-KISAN, KCC, and buyer messages before you click links.',
  },
  {
    q: 'How can I contact the platform creator for FPO onboarding or support?',
    a: 'You can reach platform founder OM Prasad directly at o5934492@gmail.com or submit the OTP-verified enquiry form below — all enquiries are routed to o5934492@gmail.com.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  language,
  onChangeLanguage,
  weather,
  isAuthenticated,
  onOpenAuth,
  onGoToDashboard,
  onOpenMarket,
  onOpenLandAdviser,
  onOpenTutorials,
  onOpenKnowledge,
  onOpenEmailScanner,
}) => {
  const t = getTranslations(language);
  const prefersReduced = useReducedMotion();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [contactForm, setContactForm] = useState({ name: '', phoneOrEmail: '', message: '' });
  const [contactOtpToken, setContactOtpToken] = useState<string | null>(null);
  const [contactOtpVerifiedFor, setContactOtpVerifiedFor] = useState<string | null>(null);
  const [contactStatus, setContactStatus] = useState<{
    type: 'idle' | 'sending' | 'ok' | 'err';
    msg?: string;
    emailDispatched?: boolean;
    recipient?: string;
    fallbackMailtoUrl?: string;
  }>({
    type: 'idle',
  });

  const features = [
    {
      icon: Camera,
      title: 'AI Crop Doctor',
      desc: 'Fast compressed-photo leaf scanning returning predictable clinical sections: severity, symptoms, organic & chemical PPE care.',
      kicker: 'Vision Inspection',
    },
    {
      icon: Bot,
      title: 'Any-Language Streaming AI',
      desc: 'Real-time streaming agronomy answers in any world or Indian language you ask in, plus voice input.',
      kicker: 'Instant Streaming',
    },
    {
      icon: Compass,
      title: 'AI Land Adviser',
      desc: 'Upload a photo of your farm land to discover the #1 best crop, terrain-linked disease risks, prevention steps & organic cures.',
      kicker: 'Field Photo Vision',
    },
    {
      icon: Sprout,
      title: 'Smart Crop Recommendation',
      desc: 'Compare Kharif, Rabi, and Zaid crops side by side using soil pH, NPK, water availability, and budget.',
      kicker: 'Seasonal Planning',
    },
    {
      icon: CloudSun,
      title: 'Weather & Irrigation Intelligence',
      desc: 'Live district weather from Open-Meteo with rain-adjusted irrigation alerts and 7-day wind/spray warnings.',
      kicker: 'Live District Forecast',
    },
    {
      icon: Wifi,
      title: 'Wi-Fi Motor Pump Control',
      desc: 'Pair your ESP32 or smart farm starter relay over Wi-Fi, set auto-shutoff timers, and start or stop irrigation remotely.',
      kicker: 'Smart IoT & Tutorial',
    },
    {
      icon: Droplets,
      title: 'Soil Health & Nutrients',
      desc: 'Log accredited Soil Health Card NPK & pH values, track organic carbon, and plan balanced fertilizer splits.',
      kicker: 'Lab-Grounded Records',
    },
    {
      icon: Wallet,
      title: 'Farm Finance Manager',
      desc: 'Track seeds, fertilizers, labour, and electricity costs against expected harvest revenue and net profit.',
      kicker: 'Transparent Accounting',
    },
    {
      icon: TrendingUp,
      title: 'Mandi & Direct Marketplace',
      desc: 'Compare market benchmarks, list your harvest directly for verified buyers, and book nearby rental machinery.',
      kicker: 'Farmer Economy',
    },
    {
      icon: Landmark,
      title: 'Government Schemes & Loans',
      desc: 'Verified official references for PM-KISAN, PMFBY, KCC, Soil Health Card, and EMI repayment calculators.',
      kicker: 'Official Resources',
    },
    {
      icon: MailCheck,
      title: 'AI Email Scam Scanner',
      desc: 'Scan PM-KISAN, KCC bank KYC, and buyer emails or .eml files to catch phishing links, lookalike senders & fee fraud.',
      kicker: 'Email Cyber Shield',
      routeAction: onOpenEmailScanner,
    },
  ];

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.phoneOrEmail.trim() || !contactForm.message.trim()) {
      setContactStatus({ type: 'err', msg: 'Please fill in your name, contact info, and message.' });
      return;
    }
    if (!contactOtpToken) {
      setContactStatus({
        type: 'err',
        msg: 'Please request and verify the 6-digit OTP for your phone or email before sending your enquiry.',
      });
      return;
    }
    setContactStatus({ type: 'sending' });
    try {
      const res = await apiFetch<{
        message: string;
        emailDispatched: boolean;
        recipient: string;
        fallbackMailtoUrl?: string;
      }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify({
          ...contactForm,
          otpToken: contactOtpToken,
        }),
      });
      setContactStatus({
        type: 'ok',
        msg: res.message,
        emailDispatched: res.emailDispatched,
        recipient: res.recipient,
        fallbackMailtoUrl: res.fallbackMailtoUrl,
      });
      setContactForm({ name: '', phoneOrEmail: '', message: '' });
      setContactOtpToken(null);
      setContactOtpVerifiedFor(null);
    } catch (err: any) {
      setContactStatus({ type: 'err', msg: err.message || 'Could not send enquiry.' });
    }
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
  };

  return (
    <div id="top" className="min-h-screen bg-[#FAF9F4] text-[#1E2822]">
      {/* Sticky Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-40 border-b border-[#133427]/12 bg-[#FAF9F4]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-3.5">
          <AnimatedLogo onClick={() => scrollToSection('top')} />

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#1E2822]/80" aria-label="Main navigation">
            <a href="#features" className="hover:text-[#133427] transition-colors whitespace-nowrap shrink-0">
              {t.navFeatures}
            </a>
            <button
              type="button"
              onClick={() => (onOpenMarket ? onOpenMarket() : scrollToSection('solutions'))}
              className="hover:text-[#133427] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Market
            </button>
            <a href="#ai-tools" className="hover:text-[#133427] transition-colors whitespace-nowrap shrink-0">
              {t.navAiTools}
            </a>
            <a href="#ai-integrity" className="hover:text-[#133427] transition-colors whitespace-nowrap shrink-0">
              AI Integrity
            </a>
            <a href="#contact" className="hover:text-[#133427] transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden lg:flex items-center gap-1.5 rounded-lg border border-[#133427]/15 bg-white px-2.5 py-1.5 text-xs text-[#1E2822]/80">
              <Globe className="w-3.5 h-3.5 text-[#9E7827]" aria-hidden="true" />
              <select
                aria-label="Select language"
                value={language}
                onChange={(e) => onChangeLanguage(e.target.value as Language)}
                className="bg-transparent font-semibold text-[#133427] focus:outline-none cursor-pointer"
              >
                <LanguageOptGroups />
              </select>
            </div>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={onGoToDashboard}
                className="rounded-lg bg-[#133427] px-4 py-2 text-xs sm:text-sm font-semibold text-[#FAF9F4] hover:bg-[#0C241C] transition-colors whitespace-nowrap shrink-0 cursor-pointer border border-[#C89F47]/40"
              >
                Open Dashboard
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="rounded-lg bg-[#133427] px-4 py-2 text-xs sm:text-sm font-semibold text-[#FAF9F4] hover:bg-[#0C241C] transition-colors whitespace-nowrap shrink-0 cursor-pointer border border-[#C89F47]/40"
              >
                {t.navGetStarted}
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden rounded-lg p-2 text-[#1F4D3A] hover:bg-[#DCE8D5]/60"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#1F4D3A]/10 bg-[#F8F6EF] px-6 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm font-medium">
              <button type="button" onClick={() => scrollToSection('features')} className="text-left py-1.5 text-[#1F4D3A]">
                {t.navFeatures}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onOpenMarket) onOpenMarket();
                  else scrollToSection('solutions');
                }}
                className="text-left py-1.5 text-[#1F4D3A]"
              >
                Market
              </button>
              <button type="button" onClick={() => scrollToSection('ai-tools')} className="text-left py-1.5 text-[#1F4D3A]">
                {t.navAiTools}
              </button>
              <button type="button" onClick={() => scrollToSection('about')} className="text-left py-1.5 text-[#1F4D3A]">
                {t.navAbout}
              </button>
              <button type="button" onClick={() => scrollToSection('contact')} className="text-left py-1.5 text-[#1F4D3A]">
                Contact
              </button>
            </div>
            <div className="pt-2 border-t border-[#133427]/10 flex items-center justify-between">
              <select
                aria-label="Mobile language selector"
                value={language}
                onChange={(e) => onChangeLanguage(e.target.value as Language)}
                className="rounded-lg border border-[#133427]/20 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#133427]"
              >
                <LanguageOptGroups />
              </select>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('login');
                  }}
                  className="text-xs font-semibold text-[#1F4D3A] underline"
                >
                  {t.navLogin}
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <HeroAnimation
        line1={t.heroHeadlineLine1}
        line2={t.heroHeadlineLine2}
        subheading={t.heroSubheading}
        exploreLabel={t.heroBtnExplore}
        startLabel={t.heroBtnStart}
        onExplore={() => scrollToSection('features')}
        onStart={() => (isAuthenticated ? onGoToDashboard() : onOpenAuth('register'))}
      />

      {/* Quick Action Bar below Hero */}
      <div className="border-b border-[#133427]/12 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-3 text-[#1E2822]/80">
            <span className="font-semibold text-[#133427]">Built for Indian &amp; Global Agriculture</span>
            <span aria-hidden="true">·</span>
            <span>44 Languages (All 22 Indian + Worldwide)</span>
            <span aria-hidden="true">·</span>
            <span>Offline-ready PWA</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <PWAInstallButton compact />
            {onOpenTutorials && (
              <button
                type="button"
                onClick={onOpenTutorials}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C89F47]/60 bg-[#FAF9F4] px-3 py-1.5 text-xs font-semibold text-[#133427] hover:bg-[#E5C77B]/20 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Video className="w-3.5 h-3.5 text-[#9E7827]" />
                <span>Videos &amp; Tutorials</span>
              </button>
            )}
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="font-semibold text-[#133427] hover:text-[#9E7827] transition-colors whitespace-nowrap cursor-pointer"
              >
                Farmer & Buyer Login →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* About KISAN SETU */}
      <section id="about" className="relative mx-auto max-w-7xl px-6 py-16 lg:py-20">
        <FloatingLeaves />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <ScrollReveal className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wider text-[#8B674A] uppercase">About KISAN SETU</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1F4D3A] text-balance">
              A dependable digital companion from the first seed to final sale.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#27332C]/80">
              Farmers make dozens of high-stakes decisions every week — when to irrigate, what caused leaf spotting, how to mark exact field boundaries, and where to sell fairly. KISAN SETU brings Krishi Guru Aarav voice agronomy, GPS Land Evidence mapping, structured leaf scanning, AI Email Scam defense, anti-scam crop marketing, and farm accounting into one calm, trustworthy workspace.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#1F4D3A]/10">
              <div>
                <p className="font-semibold text-[#1F4D3A] text-sm">Honest Data Boundaries</p>
                <p className="mt-1 text-xs text-[#27332C]/75 leading-relaxed">
                  Verified lab soil cards, live Open-Meteo forecasts, and AI estimates are always clearly distinguished.
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#1F4D3A] text-sm">Verified Google &amp; Apple Access</p>
                <p className="mt-1 text-xs text-[#27332C]/75 leading-relaxed">
                  Strict Google/Apple sign-in and compulsory farmer portrait verification keep every buyer and seller safe.
                </p>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => (isAuthenticated ? onGoToDashboard() : onOpenAuth('register'))}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#163829] transition-colors cursor-pointer"
              >
                <span>{isAuthenticated ? 'Open Farmer Workspace' : 'Sign In with Google / Apple'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </ScrollReveal>

          <ScrollReveal variant="scaleIn" delay={0.1} className="lg:col-span-6">
            <div className="h-full overflow-hidden rounded-2xl border border-[#1F4D3A]/12 bg-white">
              <img
                src={GENERATED_IMAGES.farmerTablet}
                alt="Indian farmer inspecting field crop health with digital tablet"
                referrerPolicy="no-referrer"
                className="w-full h-72 lg:h-full object-cover"
              />
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Smart Agriculture Features Grid */}
      <section id="features" className="border-y border-[#1F4D3A]/10 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-6">
          <ScrollReveal>
            <p className="text-xs font-semibold tracking-wider text-[#8B674A] uppercase">Platform Capabilities</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#1F4D3A] text-balance">
              Everything required to run a modern farm in one place.
            </h2>
            <p className="mt-2 max-w-2xl text-sm sm:text-base text-[#27332C]/75">
              Every module is connected to real calculations, persistent farm records, or live weather and AI APIs.
            </p>
          </ScrollReveal>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {features.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <AnimatedCard
                  key={feat.title}
                  delay={idx * 0.04}
                  onClick={() =>
                    (feat as any).routeAction
                      ? (feat as any).routeAction()
                      : isAuthenticated
                        ? onGoToDashboard()
                        : onOpenAuth('login')
                  }
                  className="p-5 flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#DCE8D5]/70 text-[#1F4D3A] transition-transform duration-200 group-hover:scale-110">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <span className="text-[11px] font-medium text-[#8B674A]">{feat.kicker}</span>
                    </div>
                    <h3 className="mt-4 font-display text-base font-bold text-[#1F4D3A]">
                      {feat.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#27332C]/75">
                      {feat.desc}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#1F4D3A]/8 text-xs font-semibold text-[#1F4D3A] inline-flex items-center gap-1">
                    <span>Open tool</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </AnimatedCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI Tools Preview (AI Crop Doctor + AI Assistant) */}
      <section id="ai-tools" className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
        <ScrollReveal>
          <p className="text-xs font-semibold tracking-wider text-[#8B674A] uppercase">Artificial Intelligence</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#1F4D3A]">
            Practical AI built for leaf diagnosis and daily crop decisions.
          </h2>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <ScrollReveal className="lg:col-span-7">
            <div className="h-full rounded-2xl border border-[#1F4D3A]/12 bg-white p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-display text-xl font-bold text-[#1F4D3A]">AI Crop Doctor Preview</h3>
                  <span className="text-xs font-medium text-[#8B674A]">Gemini Vision · Honest Uncertainty</span>
                </div>
                <p className="mt-2 text-sm text-[#27332C]/75">
                  Upload or snap a leaf photo. KISAN SETU scans visible symptoms and surfaces causes, preventive care, organic & PPE guidance, and when to verify with your local KVK expert.
                </p>
                <div className="mt-5 relative overflow-hidden rounded-xl border border-[#6DAB72]/50">
                  <img
                    src={GENERATED_IMAGES.cropLeaf}
                    alt="Healthy green crop leaf inspected under sunlight"
                    referrerPolicy="no-referrer"
                    className="w-full h-60 object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-[#143326]/85 px-4 py-2.5 text-xs text-[#F8F6EF] flex items-center justify-between">
                    <span>Leaf Inspection Ready · Structured Clinical Output</span>
                    <span className="font-mono text-[#DCE8D5]">Camera / Upload</span>
                  </div>
                </div>
              </div>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => (isAuthenticated ? onGoToDashboard() : onOpenAuth('login'))}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1F4D3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163829] transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Try AI Crop Doctor</span>
                </button>
              </div>
            </div>
          </ScrollReveal>

          <ScrollReveal delay={0.1} className="lg:col-span-5 flex flex-col gap-6">
            <div className="rounded-2xl border border-[#1F4D3A]/12 bg-white p-6 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-[#1F4D3A]">
                  Krishi Guru Aarav &amp; Any-Language AI
                </h3>
                <p className="mt-2 text-sm text-[#27332C]/75">
                  Speak or type in Hindi, Bengali, Marathi, Tamil, Telugu, Punjabi, English, or any language for instant voice &amp; streaming replies on symptoms, prevention, and organic remedies.
                </p>
                <div className="mt-4 space-y-2.5 rounded-xl bg-[#F8F6EF] p-3.5 border border-[#1F4D3A]/10 text-sm">
                  <div className="rounded-lg bg-white p-3 border border-[#1F4D3A]/10">
                    <p className="text-xs font-medium text-[#8B674A]">Sample Farmer Question</p>
                    <p className="mt-1 text-xs text-[#1F4D3A] font-medium">
                      “मेरी 21 दिन की गेहूं की फसल में पत्तियां पीली हो रही हैं। बारिश के मौसम में सिंचाई करूं या नहीं?”
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => (isAuthenticated ? onGoToDashboard() : onOpenAuth('login'))}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#1F4D3A]/25 bg-[#F8F6EF] px-4 py-2.5 text-sm font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/60 transition-colors cursor-pointer"
                >
                  <Bot className="w-4 h-4" />
                  <span>Open Krishi Guru Aarav</span>
                </button>
              </div>
            </div>

            <div className="flex-1 rounded-2xl border border-[#1F4D3A]/12 bg-[#DCE8D5]/35 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-[#1F4D3A]">AI Land Adviser &amp; GPS Map</h3>
                  <span className="text-xs font-semibold text-[#8B674A]">Photo + Boundary Evidence</span>
                </div>
                <p className="mt-2 text-sm text-[#27332C]/80">
                  Snap your farmland photo for the #1 best crop &amp; organic disease guide, or mark field corners on Google Maps to download a Land Evidence certificate.
                </p>
              </div>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => (onOpenLandAdviser ? onOpenLandAdviser() : isAuthenticated ? onGoToDashboard() : onOpenAuth('login'))}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1F4D3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163829] transition-colors cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-[#6DAB72]" />
                  <span>Analyze My Land Photo</span>
                </button>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* AI Capabilities & Application Integrity Architecture */}
      <section id="ai-integrity" className="bg-[#0C241C] text-[#FAF9F4] py-16 lg:py-20 border-y border-[#C89F47]/25">
        <div className="mx-auto max-w-7xl px-6 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <ScrollReveal className="max-w-2xl">
              <p className="text-xs font-bold tracking-widest text-[#E5C77B] uppercase">
                AI Capabilities &amp; Integrity Guarantees
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Fast agricultural AI engineered with strict honesty, safety, and anti-scam guardrails.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#FAF9F4]/75 leading-relaxed">
                Every AI endpoint executes securely on our server and obeys transparent agronomic boundaries — never guessing soil lab chemistry or faking market arrivals.
              </p>
            </ScrollReveal>

            <div className="flex flex-wrap gap-3">
              {onOpenKnowledge && (
                <button
                  type="button"
                  onClick={onOpenKnowledge}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#C89F47] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0C241C] hover:bg-[#E5C77B] transition-colors cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  <span>Explore Farmer Success Stories</span>
                </button>
              )}
              {onOpenTutorials && (
                <button
                  type="button"
                  onClick={onOpenTutorials}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E5C77B]/40 bg-white/5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <Video className="w-4 h-4 text-[#E5C77B]" />
                  <span>Videos &amp; Tutorials</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                num: '01',
                icon: Sparkles,
                title: 'Fast Multilingual Streaming',
                desc: 'Server-side Gemini streaming responds in seconds across any Indian or world language, with toggleable Deep Reasoning mode for complex crop plans.',
              },
              {
                num: '02',
                icon: Camera,
                title: 'Visual Identity & Vision Guard',
                desc: 'Blocks stock, Google, and website images on farmer & land uploads. Crop Doctor & Land Adviser include qualitative confidence and KVK escalation.',
              },
              {
                num: '03',
                icon: Lock,
                title: 'Anti-Scam Crop Survey Gate',
                desc: 'Every Market listing passes an AI scam-detection survey checking mandi price floors, moisture, physical inspection permission, and advance-payment fraud cues.',
              },
              {
                num: '04',
                icon: ShieldCheck,
                title: 'Verified Provenance & Zero-Trust Rules',
                desc: 'Separates live Open-Meteo forecasts from CACP/MSP snapshots and lab Soil Health Cards, backed by verified Google/Apple auth and Firestore owner isolation.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.num}
                  className="rounded-2xl border border-[#FAF9F4]/12 bg-[#133427]/85 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#E5C77B]">{item.num}</span>
                      <Icon className="w-4 h-4 text-[#E5C77B]" aria-hidden="true" />
                    </div>
                    <h3 className="mt-3 font-display text-base font-bold text-white">{item.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#FAF9F4]/75">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Crop Growth Journey Section */}
      <section className="border-y border-[#1F4D3A]/10 bg-white py-16">
        <div className="mx-auto max-w-7xl px-6">
          <ScrollReveal>
            <p className="text-xs font-semibold tracking-wider text-[#8B674A] uppercase">Farm Growth Journey</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#1F4D3A]">
              Guided support across every crop growth stage.
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[#27332C]/75">
              KISAN SETU tracks your sowing date and expected harvest cycle to surface timely irrigation, nutrient, and scouting reminders.
            </p>
          </ScrollReveal>
          <div className="mt-8">
            <CropGrowthTimeline activeStage="Flowering" cropName="Sample Rabi Mustard Cycle" daysElapsed={64} progressPercent={58} />
          </div>
        </div>
      </section>

      {/* Solutions: Weather + Mandi + Schemes */}
      <section id="solutions" className="mx-auto max-w-7xl px-6 py-16 lg:py-20 space-y-14">
        {/* Live Weather + Smart Irrigation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <ScrollReveal className="lg:col-span-6 rounded-2xl border border-[#1F4D3A]/12 bg-white p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#8B674A] uppercase">Live Weather Intelligence</p>
              <h3 className="mt-2 font-display text-2xl font-bold text-[#1F4D3A]">
                Condition-matched district forecasts
              </h3>
              <p className="mt-2 text-sm text-[#27332C]/75">
                Powered by Open-Meteo with explicit source attribution and timestamps — never mocked weather.
              </p>

              {weather ? (
                <div className="mt-6 rounded-xl bg-[#F8F6EF] p-5 border border-[#1F4D3A]/10">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <WeatherAnimation
                      weatherCode={weather.current.weatherCode}
                      windSpeed={weather.current.windSpeed}
                      precipitationProb={weather.current.precipitationProb}
                      isDay={weather.current.isDay}
                    />
                    <div className="text-right">
                      <p className="font-mono text-3xl font-bold text-[#1F4D3A] tabular-nums">
                        {Math.round(weather.current.temperature)}°C
                      </p>
                      <p className="text-xs text-[#27332C]/70">{weather.locationName}</p>
                    </div>
                  </div>
                  <p className="mt-4 text-[11px] text-[#27332C]/65">
                    Source: {weather.source} · Updated {new Date(weather.fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              ) : (
                <div className="mt-6 rounded-xl bg-[#F8F6EF] p-5 border border-[#1F4D3A]/10 text-sm text-[#27332C]/75">
                  Fetching live district weather from Open-Meteo...
                </div>
              )}
            </div>
            <div className="mt-6">
              <img
                src={GENERATED_IMAGES.smartIrrigation}
                alt="Precision drip irrigation lines in green vegetable rows"
                referrerPolicy="no-referrer"
                className="w-full h-44 object-cover rounded-xl"
              />
            </div>
          </ScrollReveal>

          {/* Mandi & Marketplace Snapshot */}
          <ScrollReveal delay={0.1} className="lg:col-span-6 rounded-2xl border border-[#1F4D3A]/12 bg-white p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#8B674A] uppercase">Mandi & Direct Market</p>
              <h3 className="mt-2 font-display text-2xl font-bold text-[#1F4D3A]">
                Transparent market benchmarks
              </h3>
              <p className="mt-2 text-sm text-[#27332C]/75">
                Compare mandi reference rates per quintal and list your harvest directly for buyer offers. Sample benchmarks below are explicitly marked.
              </p>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#1F4D3A]/15 text-[#8B674A]">
                      <th className="py-2 font-semibold">Crop</th>
                      <th className="py-2 font-semibold">Mandi</th>
                      <th className="py-2 font-semibold text-right">Modal ₹/qtl</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F4D3A]/10">
                    {REFERENCE_MANDI_PRICES.slice(0, 4).map((row: MandiPriceRow) => (
                      <tr key={row.id}>
                        <td className="py-2.5 font-medium text-[#1F4D3A]">{row.crop}</td>
                        <td className="py-2.5 text-[#27332C]/75">
                          {row.mandi}, {row.state}
                        </td>
                        <td className="py-2.5 text-right font-mono font-semibold text-[#1F4D3A] tabular-nums">
                          ₹{row.modalPrice.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-[11px] text-[#8B674A]">
                Reference MSP & Sample Mandi Snapshot · Never disguised as live Agmarknet arrivals.
              </p>
            </div>
            <div className="mt-6">
              <img
                src={GENERATED_IMAGES.harvestProduce}
                alt="Harvested Indian wheat and basmati rice in jute sacks"
                referrerPolicy="no-referrer"
                className="w-full h-44 object-cover rounded-xl"
              />
            </div>
          </ScrollReveal>
        </div>

        {/* Government Schemes Preview */}
        <ScrollReveal>
          <div className="rounded-2xl border border-[#1F4D3A]/12 bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#8B674A] uppercase">Indian Government Schemes</p>
                <h3 className="mt-1 font-display text-2xl font-bold text-[#1F4D3A]">
                  Verified scheme guides with official portal links
                </h3>
              </div>
              <button
                type="button"
                onClick={() => (isAuthenticated ? onGoToDashboard() : onOpenAuth('login'))}
                className="text-sm font-semibold text-[#1F4D3A] hover:text-[#6DAB72] cursor-pointer"
              >
                Explore all schemes →
              </button>
            </div>
            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
              {VERIFIED_GOV_SCHEMES.slice(0, 3).map((scheme) => (
                <div key={scheme.id} className="rounded-xl border border-[#1F4D3A]/12 bg-[#F8F6EF]/60 p-4">
                  <p className="text-xs text-[#8B674A]">{scheme.category} · {scheme.stateScope}</p>
                  <h4 className="mt-1 font-display text-base font-bold text-[#1F4D3A]">{scheme.name}</h4>
                  <p className="mt-2 text-xs leading-relaxed text-[#27332C]/80">{scheme.benefits}</p>
                  <p className="mt-3 text-[11px] text-[#27332C]/65">
                    Verified {scheme.lastVerified} · {scheme.source}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </ScrollReveal>

        {/* Farmer Education Preview + Why Choose KISAN SETU */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <ScrollReveal className="lg:col-span-7 rounded-2xl border border-[#1F4D3A]/12 bg-white p-6">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#8B674A] uppercase">
              <BookOpen className="w-4 h-4" />
              <span>Knowledge Centre</span>
            </div>
            <h3 className="mt-2 font-display text-2xl font-bold text-[#1F4D3A]">
              Step-by-step field guides for beginners & experienced farmers
            </h3>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {KNOWLEDGE_GUIDES.slice(0, 2).map((guide) => (
                <div key={guide.id} className="rounded-xl border border-[#1F4D3A]/10 overflow-hidden bg-[#F8F6EF]/50">
                  <img
                    src={guide.imageUrl}
                    alt={guide.title}
                    referrerPolicy="no-referrer"
                    className="h-32 w-full object-cover"
                  />
                  <div className="p-4">
                    <p className="text-[11px] text-[#8B674A]">
                      {guide.category} · {guide.readTime}
                    </p>
                    <h4 className="mt-1 font-display text-sm font-bold text-[#1F4D3A]">{guide.title}</h4>
                  </div>
                </div>
              ))}
            </div>
          </ScrollReveal>

          <ScrollReveal delay={0.1} className="lg:col-span-5 rounded-2xl border border-[#1F4D3A]/12 bg-[#1F4D3A] p-6 text-[#F8F6EF] flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#6DAB72] uppercase">Why Choose KISAN SETU</p>
              <h3 className="mt-2 font-display text-2xl font-bold">Built on trust, anti-scam market protection, and field utility.</h3>
              <ul className="mt-5 space-y-3 text-sm text-[#DCE8D5]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#6DAB72] shrink-0 mt-0.5" />
                  <span>Direct Farmer Market with identity portraits, price comparison, and AI anti-scam survey gate.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#6DAB72] shrink-0 mt-0.5" />
                  <span>Compulsory Google &amp; Apple authentication blocking random names, demo accounts &amp; disposable emails.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#6DAB72] shrink-0 mt-0.5" />
                  <span>Private farmer data isolation, GPS land evidence certificates, and KVK escalation guidance.</span>
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => (isAuthenticated ? onGoToDashboard() : onOpenAuth('register'))}
              className="mt-6 w-full rounded-lg bg-[#6DAB72] py-3 text-sm font-semibold text-[#143326] hover:bg-[#DCE8D5] transition-colors cursor-pointer"
            >
              Join as Farmer or Customer
            </button>
          </ScrollReveal>
        </div>

        {/* FAQ Accordion */}
        <ScrollReveal>
          <div className="rounded-2xl border border-[#1F4D3A]/12 bg-white p-6 sm:p-8">
            <h3 className="font-display text-2xl font-bold text-[#1F4D3A]">Frequently Asked Questions</h3>
            <div className="mt-5 divide-y divide-[#1F4D3A]/10">
              {FAQS.map((item, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div key={item.q} className="py-3.5">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaqIdx(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 text-left font-semibold text-sm sm:text-base text-[#1F4D3A] cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {open && (
                      <p className="mt-2.5 text-sm leading-relaxed text-[#27332C]/80">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </ScrollReveal>

        {/* Contact Section */}
        <ScrollReveal>
          <div id="contact" className="grid grid-cols-1 lg:grid-cols-12 gap-8 rounded-2xl border border-[#1F4D3A]/12 bg-white p-6 sm:p-8">
            <div className="lg:col-span-5 space-y-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#8B674A] uppercase">Contact & Partnerships</p>
                <h3 className="mt-2 font-display text-2xl font-bold text-[#1F4D3A]">
                  Questions from FPOs, buyers, or farmers?
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#27332C]/75">
                  Reach out for direct market onboarding, regional language packs, or FPO/KVK partnerships.
                </p>
              </div>
              <div className="rounded-xl border border-[#1F4D3A]/12 bg-[#F8F6EF] p-4 space-y-1.5">
                <p className="text-[11px] font-semibold tracking-wider text-[#8B674A] uppercase">Platform Founder & Contact</p>
                <p className="font-display text-base font-bold text-[#1F4D3A]">OM Prasad</p>
                <p className="text-xs text-[#27332C]/80">
                  Enquiries sent below are OTP-verified and routed directly to{' '}
                  <a
                    href="mailto:o5934492@gmail.com"
                    className="font-mono font-semibold text-[#1F4D3A] underline hover:text-[#6DAB72]"
                  >
                    o5934492@gmail.com
                  </a>
                </p>
              </div>
            </div>
            <form onSubmit={handleContactSubmit} className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-[#1F4D3A] mb-1">
                    Your Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={contactForm.name}
                    onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Harpreet Singh"
                    className="w-full rounded-lg border border-[#1F4D3A]/20 bg-[#F8F6EF]/50 px-3.5 py-2.5 text-sm focus:border-[#1F4D3A] focus:outline-none focus:ring-2 focus:ring-[#6DAB72]/40"
                  />
                </div>
                <div>
                  <label htmlFor="contact-info" className="block text-xs font-semibold text-[#1F4D3A] mb-1">
                    Phone or Email (OTP Verified)
                  </label>
                  <input
                    id="contact-info"
                    type="text"
                    value={contactForm.phoneOrEmail}
                    onChange={(e) => setContactForm((p) => ({ ...p, phoneOrEmail: e.target.value }))}
                    placeholder="e.g. 9876543210 or your@gmail.com"
                    className="w-full rounded-lg border border-[#1F4D3A]/20 bg-[#F8F6EF]/50 px-3.5 py-2.5 text-sm focus:border-[#1F4D3A] focus:outline-none focus:ring-2 focus:ring-[#6DAB72]/40"
                  />
                </div>
              </div>

              <FormOtpVerification
                contact={contactForm.phoneOrEmail}
                purpose="enquiry"
                verifiedToken={contactOtpToken}
                verifiedForContact={contactOtpVerifiedFor}
                onVerified={(tok, verifiedContact) => {
                  setContactOtpToken(tok);
                  setContactOtpVerifiedFor(verifiedContact);
                  setContactStatus((prev) => (prev.type === 'err' ? { type: 'idle' } : prev));
                }}
                onReset={() => {
                  setContactOtpToken(null);
                  setContactOtpVerifiedFor(null);
                }}
                label="Verify Phone or Email via 6-Digit OTP (Required *)"
              />

              <div>
                <label htmlFor="contact-msg" className="block text-xs font-semibold text-[#1F4D3A] mb-1">
                  Message
                </label>
                <textarea
                  id="contact-msg"
                  rows={3}
                  value={contactForm.message}
                  onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="How can KISAN SETU help your farm, buyers, or cooperative?"
                  className="w-full rounded-lg border border-[#1F4D3A]/20 bg-[#F8F6EF]/50 px-3.5 py-2.5 text-sm focus:border-[#1F4D3A] focus:outline-none focus:ring-2 focus:ring-[#6DAB72]/40"
                />
              </div>
              {contactStatus.type === 'err' && (
                <p className="text-xs font-medium text-[#C9784A]" role="alert">
                  {contactStatus.msg}
                </p>
              )}
              {contactStatus.type === 'ok' && (
                <div className="rounded-xl border border-[#3E8E63]/35 bg-[#DCE8D5]/60 p-3 text-xs text-[#1F4D3A] space-y-2">
                  <p className="font-semibold">{contactStatus.msg}</p>
                  {!contactStatus.emailDispatched && contactStatus.fallbackMailtoUrl && (
                    <a
                      href={contactStatus.fallbackMailtoUrl}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F4D3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163829]"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Open Email App to o5934492@gmail.com</span>
                    </a>
                  )}
                </div>
              )}
              <button
                type="submit"
                disabled={contactStatus.type === 'sending' || !contactOtpToken}
                className="rounded-lg bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#163829] disabled:opacity-55 transition-colors cursor-pointer"
              >
                {contactStatus.type === 'sending'
                  ? 'Sending to o5934492@gmail.com...'
                  : 'Send OTP-Verified Enquiry'}
              </button>
            </form>
          </div>
        </ScrollReveal>
      </section>

      {/* Animated Footer */}
      <footer className="relative overflow-hidden border-t border-[#C89F47]/25 bg-[#0C241C] text-[#FAF9F4]">
        <div className="mx-auto max-w-7xl px-6 py-14 relative z-10">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 pb-10 border-b border-[#FAF9F4]/15">
            <div>
              <AnimatedLogo light size="lg" onClick={() => scrollToSection('top')} />
              <p className="mt-3 font-display text-xl sm:text-2xl font-bold text-[#E5C77B] text-balance">
                {t.footerTagline}
              </p>
              <p className="mt-1.5 text-xs text-[#FAF9F4]/75">
                {t.brandTagline} · Built for Indian farmers across Kharif, Rabi & Zaid seasons.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => (isAuthenticated ? onGoToDashboard() : onOpenAuth('register'))}
                className="rounded-lg bg-[#C89F47] px-5 py-2.5 text-sm font-semibold text-[#0C241C] hover:bg-[#E5C77B] transition-colors cursor-pointer"
              >
                Start Farming Smarter
              </button>
            </div>
          </div>

          {/* Growing plant illustration from bottom */}
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#F8F6EF]/75">
            <div className="flex items-center gap-4">
              <motion.svg
                width="36"
                height="36"
                viewBox="0 0 36 36"
                fill="none"
                aria-hidden="true"
                initial={prefersReduced ? false : { y: 12, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
              >
                <path d="M18 34V12" stroke="#DCE8D5" strokeWidth="2.5" strokeLinecap="round" />
                <motion.path
                  d="M18 24C11 23 8 18 8 15C13 14 17 18 18 24Z"
                  fill="#6DAB72"
                  animate={prefersReduced ? undefined : { rotate: [0, -3, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                  style={{ originX: '18px', originY: '24px' }}
                />
                <motion.path
                  d="M18 19C25 18 28 13 28 10C23 9 19 13 18 19Z"
                  fill="#DCE8D5"
                  animate={prefersReduced ? undefined : { rotate: [0, 3, 0] }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                  style={{ originX: '18px', originY: '19px' }}
                />
              </motion.svg>
              <span>
                © {new Date().getFullYear()} KISAN SETU · Created by <strong>OM Prasad</strong> (
                <a href="mailto:o5934492@gmail.com" className="underline hover:text-white">
                  o5934492@gmail.com
                </a>
                )
              </span>
            </div>

            <div className="flex items-center gap-5">
              <a href="#features" className="hover:text-white transition-colors">Features</a>
              <a href="#ai-tools" className="hover:text-white transition-colors">AI Tools</a>
              <a href="#solutions" className="hover:text-white transition-colors">Market & Schemes</a>
              <a href="#contact" className="hover:text-white transition-colors">Contact</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
