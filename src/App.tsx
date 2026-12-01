import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Map,
  Sprout,
  Camera,
  Bot,
  TestTube,
  CloudSun,
  Droplets,
  Leaf,
  Calendar,
  Bug,
  Wallet,
  TrendingUp,
  Store,
  Tractor,
  Landmark,
  ShieldCheck,
  BookOpen,
  Users,
  Beef,
  Package,
  Bell,
  Settings,
  Shield,
  LogOut,
  Menu,
  X,
  Home,
  Compass,
  Video,
  Wifi,
  MapPin,
  AudioLines,
  MailCheck,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import type {
  AppNotification,
  AppRoute,
  CommunityPost,
  DiseaseReport,
  EmailScanReport,
  EquipmentBooking,
  EquipmentListing,
  ExpenseRecord,
  FarmField,
  FarmTask,
  FarmerProfile,
  FertilizerRecord,
  InventoryItem,
  IrrigationLog,
  LandAdviserReport,
  LandParcelRecord,
  Language,
  LivestockRecord,
  MarketplaceListing,
  PestRecord,
  PumpDevice,
  PumpRunLog,
  RevenueRecord,
  SeedRecord,
  SoilRecord,
  SuccessStory,
  WeatherData,
} from './types/agri';
import { getTranslations } from './data/translations';
import { INDIAN_LOCATIONS } from './data/agriReferenceData';
import { normalizeLanguageCode } from './utils/agriLogic';
import { ApiError, apiFetch, getAuthToken, setAuthToken } from './utils/apiClient';
import { auth } from './lib/firebase';
import { IntroSplash } from './components/animations/IntroSplash';
import { AnimatedLogo } from './components/animations/AnimatedLogo';
import { PageTransition } from './components/animations/PageTransition';
import { LoadingAnimation } from './components/animations/LoadingAnimation';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { PWAInstallButton } from './components/pwa/PWAInstallButton';
import { LandingPage } from './components/landing/LandingPage';
import { AuthOnboardingModal } from './components/auth/AuthOnboardingModal';
import { LanguageOptGroups } from './components/common/LanguageOptGroups';
import { FarmerDashboard } from './components/dashboard/FarmerDashboard';
import { AIAssistantView } from './components/modules/AIAssistantView';
import { AICropDoctorView } from './components/modules/AICropDoctorView';
import { CropPlannerSoilView } from './components/modules/CropPlannerSoilView';
import { WeatherIrrigationView } from './components/modules/WeatherIrrigationView';
import { CalendarTasksView } from './components/modules/CalendarTasksView';
import { FertilizerSeedsPestView } from './components/modules/FertilizerSeedsPestView';
import { FarmFinanceView } from './components/modules/FarmFinanceView';
import { EconomyMarketView } from './components/modules/EconomyMarketView';
import { SchemesInsuranceView } from './components/modules/SchemesInsuranceView';
import { KnowledgeCommunityView } from './components/modules/KnowledgeCommunityView';
import { FarmLandLivestockInventoryView } from './components/modules/FarmLandLivestockInventoryView';
import { SettingsNotificationsAdminView } from './components/modules/SettingsNotificationsAdminView';
import { LandAdviserView } from './components/modules/LandAdviserView';
import { VideosTutorialsView } from './components/modules/VideosTutorialsView';
import { WifiMotorPumpView } from './components/modules/WifiMotorPumpView';
import { LandMapEvidenceView } from './components/modules/LandMapEvidenceView';
import { AaravTalkingView } from './components/modules/AaravTalkingView';
import { EmailScannerView } from './components/modules/EmailScannerView';

const WEATHER_CACHE_KEY = 'kisansetu_cached_weather';
const ROUTE_SESSION_KEY = 'kisansetu_active_route';
const PENDING_TASKS_KEY_PREFIX = 'kisansetu_pending_tasks_';

const VALID_ROUTES = new Set<AppRoute>([
  'landing',
  'dashboard',
  'farm',
  'crops',
  'land-adviser',
  'land-map',
  'doctor',
  'assistant',
  'ai-talk',
  'email-scanner',
  'soil',
  'weather',
  'irrigation',
  'motor-pump',
  'fertilizer',
  'calendar',
  'pests',
  'finance',
  'mandi',
  'marketplace',
  'machinery',
  'schemes',
  'insurance',
  'knowledge',
  'community',
  'tutorials',
  'livestock',
  'inventory',
  'notifications',
  'settings',
  'admin',
]);

const CUSTOMER_ALLOWED_ROUTES = new Set<AppRoute>([
  'marketplace',
  'mandi',
  'assistant',
  'ai-talk',
  'email-scanner',
  'knowledge',
  'community',
  'tutorials',
  'notifications',
  'settings',
]);

function readPendingTasks(userId: string): FarmTask[] {
  try {
    const raw = localStorage.getItem(`${PENDING_TASKS_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePendingTasks(userId: string, list: FarmTask[]): void {
  try {
    const pending = list.filter((item) => item.offlinePendingSync);
    if (pending.length > 0) {
      localStorage.setItem(`${PENDING_TASKS_KEY_PREFIX}${userId}`, JSON.stringify(pending));
    } else {
      localStorage.removeItem(`${PENDING_TASKS_KEY_PREFIX}${userId}`);
    }
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [introDone, setIntroDone] = useState(() => {
    try {
      return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1';
    } catch {
      return false;
    }
  });
  const [route, setRoute] = useState<AppRoute>(() => {
    try {
      const saved = sessionStorage.getItem(ROUTE_SESSION_KEY) as AppRoute | null;
      if (saved && saved !== 'landing' && VALID_ROUTES.has(saved) && getAuthToken()) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'landing';
  });
  const [language, setLanguage] = useState<Language>('en');
  const [user, setUser] = useState<FarmerProfile | null>(null);
  const [authModal, setAuthModal] = useState<'login' | 'register' | 'onboarding' | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const pendingTargetRouteRef = useRef<AppRoute | null>(null);

  // Weather state
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const weatherAbortRef = useRef<AbortController | null>(null);
  const weatherSeqRef = useRef(0);
  const workspaceSeqRef = useRef(0);
  const syncInFlightRef = useRef(false);

  // Workspace collections
  const [fields, setFields] = useState<FarmField[]>([]);
  const [tasks, setTasks] = useState<FarmTask[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [revenues, setRevenues] = useState<RevenueRecord[]>([]);
  const [soilRecords, setSoilRecords] = useState<SoilRecord[]>([]);
  const [irrigationLogs, setIrrigationLogs] = useState<IrrigationLog[]>([]);
  const [pumps, setPumps] = useState<PumpDevice[]>([]);
  const [pumpLogs, setPumpLogs] = useState<PumpRunLog[]>([]);
  const [fertilizerRecords, setFertilizerRecords] = useState<FertilizerRecord[]>([]);
  const [seedRecords, setSeedRecords] = useState<SeedRecord[]>([]);
  const [pestRecords, setPestRecords] = useState<PestRecord[]>([]);
  const [diseaseReports, setDiseaseReports] = useState<DiseaseReport[]>([]);
  const [landReports, setLandReports] = useState<LandAdviserReport[]>([]);
  const [landParcels, setLandParcels] = useState<LandParcelRecord[]>([]);
  const [emailScans, setEmailScans] = useState<EmailScanReport[]>([]);
  const [livestock, setLivestock] = useState<LivestockRecord[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [marketplace, setMarketplace] = useState<MarketplaceListing[]>([]);
  const [equipment, setEquipment] = useState<EquipmentListing[]>([]);
  const [bookings, setBookings] = useState<EquipmentBooking[]>([]);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [successStories, setSuccessStories] = useState<SuccessStory[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);

  const tasksRef = useRef<FarmTask[]>(tasks);
  tasksRef.current = tasks;
  const userRef = useRef<FarmerProfile | null>(user);
  userRef.current = user;
  const routeRef = useRef<AppRoute>(route);
  routeRef.current = route;

  const t = getTranslations(language);

  const handleLanguageChange = useCallback((nextLang: Language) => {
    setLanguage(nextLang);
    if (userRef.current && getAuthToken()) {
      void apiFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ preferredLanguage: nextLang }),
      }).catch(() => {});
    }
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntroDone(true);
  }, []);

  const resetWorkspaceState = useCallback(() => {
    setFields([]);
    setTasks([]);
    setExpenses([]);
    setRevenues([]);
    setSoilRecords([]);
    setIrrigationLogs([]);
    setPumps([]);
    setPumpLogs([]);
    setFertilizerRecords([]);
    setSeedRecords([]);
    setPestRecords([]);
    setDiseaseReports([]);
    setLandReports([]);
    setLandParcels([]);
    setEmailScans([]);
    setLivestock([]);
    setInventory([]);
    setNotifications([]);
    setMarketplace([]);
    setEquipment([]);
    setBookings([]);
    setCommunityPosts([]);
    setSuccessStories([]);
    setAppointments([]);
    setWorkspaceError(null);
  }, []);

  const fetchWeather = useCallback(async (lat: number, lon: number, name: string) => {
    weatherAbortRef.current?.abort();
    const controller = new AbortController();
    weatherAbortRef.current = controller;
    const seq = ++weatherSeqRef.current;

    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const data = await apiFetch<WeatherData>(
        `/api/weather?lat=${lat}&lon=${lon}&name=${encodeURIComponent(name)}`,
        { signal: controller.signal },
      );
      if (seq !== weatherSeqRef.current) return;
      setWeather(data);
      try {
        localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(data));
      } catch {
        // ignore
      }
    } catch (err: any) {
      if (controller.signal.aborted || seq !== weatherSeqRef.current) return;
      setWeatherError(err?.message || 'Unable to load live weather.');
      try {
        const cached = localStorage.getItem(WEATHER_CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && typeof parsed === 'object' && parsed.current && Array.isArray(parsed.daily)) {
            setWeather({ ...parsed, isCached: true });
          }
        }
      } catch {
        // ignore invalid cache
      }
    } finally {
      if (seq === weatherSeqRef.current) {
        setWeatherLoading(false);
      }
    }
  }, []);

  const syncPendingTasks = useCallback(async () => {
    const activeUser = userRef.current;
    if (!activeUser || !navigator.onLine || syncInFlightRef.current) return;
    const pending = tasksRef.current.filter((tsk) => tsk.offlinePendingSync);
    if (pending.length === 0) return;

    syncInFlightRef.current = true;
    try {
      for (const tsk of pending) {
        try {
          const res = await apiFetch<{ item: FarmTask }>('/api/tasks', {
            method: 'POST',
            body: JSON.stringify({ ...tsk, offlinePendingSync: false }),
          });
          setTasks((prev) => {
            const next = prev.map((p) => (p.id === tsk.id ? res.item : p));
            writePendingTasks(activeUser.id, next);
            return next;
          });
        } catch {
          // keep queued for next online retry
        }
      }
    } finally {
      syncInFlightRef.current = false;
    }
  }, []);

  const loadWorkspace = useCallback(
    async (goWorkspace = false, explicitTargetRoute?: AppRoute) => {
      const token = getAuthToken();
      if (!token) return;
      const seq = ++workspaceSeqRef.current;
      setWorkspaceLoading(true);
      setWorkspaceError(null);
      try {
        const data = await apiFetch<any>('/api/workspace');
        if (seq !== workspaceSeqRef.current) return;

        const loadedUser = data.user as FarmerProfile;
        setUser(loadedUser);
        setLanguage(normalizeLanguageCode(loadedUser.preferredLanguage));
        setFields(data.fields || []);

        const serverTasks: FarmTask[] = Array.isArray(data.tasks) ? data.tasks : [];
        const localPending = readPendingTasks(loadedUser.id);
        const serverIds = new Set(serverTasks.map((item) => item.id));
        const mergedTasks = [
          ...localPending.filter((item) => !serverIds.has(item.id)),
          ...serverTasks,
        ];
        setTasks(mergedTasks);

        setExpenses(data.expenses || []);
        setRevenues(data.revenues || []);
        setSoilRecords(data.soilRecords || []);
        setIrrigationLogs(data.irrigationLogs || []);
        setPumps(data.pumps || []);
        setPumpLogs(data.pumpLogs || []);
        setFertilizerRecords(data.fertilizerRecords || []);
        setSeedRecords(data.seedRecords || []);
        setPestRecords(data.pestRecords || []);
        setDiseaseReports(data.diseaseReports || []);
        setLandReports(data.landReports || []);
        setLandParcels(data.landParcels || []);
        setEmailScans(data.emailScans || []);
        setLivestock(data.livestock || []);
        setInventory(data.inventory || []);
        setNotifications(data.notifications || []);
        setMarketplace(data.marketplace || []);
        setEquipment(data.equipment || []);
        setBookings(data.equipmentBookings || []);
        setCommunityPosts(data.communityPosts || []);
        setSuccessStories(data.successStories || []);
        setAppointments(data.expertAppointments || []);

        const loc = INDIAN_LOCATIONS.find(
          (l) => l.district.toLowerCase() === String(loadedUser.district).toLowerCase(),
        );
        if (loc) {
          fetchWeather(loc.lat, loc.lon, `${loc.district}, ${loc.state}`);
        }

        const targetOverride = explicitTargetRoute || pendingTargetRouteRef.current;
        pendingTargetRouteRef.current = null;
        const activeRoute = routeRef.current;

        if (targetOverride) {
          setRoute(targetOverride);
        } else if (goWorkspace) {
          setRoute(loadedUser.role === 'customer' ? 'marketplace' : 'dashboard');
        } else if (activeRoute === 'admin' && loadedUser.role !== 'admin') {
          setRoute('dashboard');
        } else if (loadedUser.role === 'customer' && activeRoute !== 'landing' && !CUSTOMER_ALLOWED_ROUTES.has(activeRoute)) {
          setRoute('marketplace');
        }
      } catch (err: any) {
        if (seq !== workspaceSeqRef.current) return;
        if (err instanceof ApiError && err.status === 401) {
          setAuthToken(null);
          setUser(null);
          resetWorkspaceState();
          setRoute('landing');
        } else {
          setWorkspaceError(
            err?.message || 'Unable to sync farm workspace right now. Please check your connection and retry.',
          );
        }
      } finally {
        if (seq === workspaceSeqRef.current) {
          setWorkspaceLoading(false);
        }
      }
    },
    [fetchWeather, resetWorkspaceState],
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'auto' });
    try {
      if (user && route !== 'landing') {
        sessionStorage.setItem(ROUTE_SESSION_KEY, route);
      } else if (route === 'landing') {
        sessionStorage.removeItem(ROUTE_SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [route, user]);

  useEffect(() => {
    if (user) {
      writePendingTasks(user.id, tasks);
    }
  }, [tasks, user]);

  useEffect(() => {
    fetchWeather(29.6857, 76.9905, 'Karnal, Haryana');
    if (getAuthToken()) {
      loadWorkspace(false);
    }
    return () => {
      weatherAbortRef.current?.abort();
    };
  }, [fetchWeather, loadWorkspace]);

  useEffect(() => {
    const handleOnline = () => {
      void syncPendingTasks();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [syncPendingTasks]);

  useEffect(() => {
    if (user && navigator.onLine && tasks.some((tsk) => tsk.offlinePendingSync)) {
      void syncPendingTasks();
    }
  }, [user, tasks, syncPendingTasks]);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const openProtectedOrAuth = (targetRoute: AppRoute) => {
    if (user) {
      setRoute(targetRoute);
      return;
    }
    pendingTargetRouteRef.current = targetRoute;
    setAuthModal('login');
  };

  const handleOpenMarketFromLanding = () => openProtectedOrAuth('marketplace');
  const handleOpenLandAdviserFromLanding = () => openProtectedOrAuth('land-adviser');
  const handleOpenTutorialsFromLanding = () => openProtectedOrAuth('tutorials');
  const handleOpenKnowledgeFromLanding = () => openProtectedOrAuth('knowledge');
  const handleOpenEmailScannerFromLanding = () => openProtectedOrAuth('email-scanner');

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    try {
      await signOut(auth);
    } catch {
      // ignore if Firebase not signed in
    }
    setAuthToken(null);
    setUser(null);
    resetWorkspaceState();
    try {
      sessionStorage.removeItem(ROUTE_SESSION_KEY);
    } catch {
      // ignore
    }
    setRoute('landing');
  };

  const handleToggleTask = async (taskId: string) => {
    const target = tasks.find((x) => x.id === taskId);
    if (!target) return;
    const nextCompleted = !target.completed;
    setWorkspaceError(null);
    setTasks((prev) => prev.map((x) => (x.id === taskId ? { ...x, completed: nextCompleted } : x)));
    if (navigator.onLine && !target.offlinePendingSync) {
      try {
        await apiFetch(`/api/tasks/${taskId}`, {
          method: 'PUT',
          body: JSON.stringify({ completed: nextCompleted }),
        });
      } catch (err: any) {
        setTasks((prev) => prev.map((x) => (x.id === taskId ? { ...x, completed: target.completed } : x)));
        setWorkspaceError(err?.message || 'Could not update task status on the server.');
      }
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    const previousTasks = tasks;
    const target = previousTasks.find((x) => x.id === taskId);
    setWorkspaceError(null);
    setTasks((prev) => prev.filter((x) => x.id !== taskId));
    if (navigator.onLine && target && !target.offlinePendingSync) {
      try {
        await apiFetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
      } catch (err: any) {
        setTasks(previousTasks);
        setWorkspaceError(err?.message || 'Could not delete task on the server.');
      }
    }
  };

  const navItems: { id: AppRoute; label: string; icon: React.ComponentType<any>; adminOnly?: boolean }[] = [
    { id: 'dashboard', label: t.navLabels.dashboard, icon: LayoutDashboard },
    { id: 'marketplace', label: t.navLabels.marketplace, icon: Store },
    { id: 'mandi', label: t.navLabels.mandi, icon: TrendingUp },
    { id: 'ai-talk', label: t.navLabels.aiTalk, icon: AudioLines },
    { id: 'assistant', label: t.navLabels.assistant, icon: Bot },
    { id: 'email-scanner', label: t.navLabels.emailScanner, icon: MailCheck },
    { id: 'land-map', label: t.navLabels.landMap, icon: MapPin },
    { id: 'land-adviser', label: t.navLabels.landAdviser, icon: Compass },
    { id: 'doctor', label: t.navLabels.doctor, icon: Camera },
    { id: 'farm', label: t.navLabels.farm, icon: Map },
    { id: 'crops', label: t.navLabels.crops, icon: Sprout },
    { id: 'soil', label: t.navLabels.soil, icon: TestTube },
    { id: 'weather', label: t.navLabels.weather, icon: CloudSun },
    { id: 'irrigation', label: t.navLabels.irrigation, icon: Droplets },
    { id: 'motor-pump', label: t.navLabels.motorPump, icon: Wifi },
    { id: 'fertilizer', label: t.navLabels.fertilizer, icon: Leaf },
    { id: 'calendar', label: t.navLabels.calendar, icon: Calendar },
    { id: 'pests', label: t.navLabels.pests, icon: Bug },
    { id: 'finance', label: t.navLabels.finance, icon: Wallet },
    { id: 'machinery', label: t.navLabels.machinery, icon: Tractor },
    { id: 'schemes', label: t.navLabels.schemes, icon: Landmark },
    { id: 'insurance', label: t.navLabels.insurance, icon: ShieldCheck },
    { id: 'knowledge', label: t.navLabels.knowledge, icon: BookOpen },
    { id: 'tutorials', label: t.navLabels.tutorials, icon: Video },
    { id: 'community', label: t.navLabels.community, icon: Users },
    { id: 'livestock', label: t.navLabels.livestock, icon: Beef },
    { id: 'inventory', label: t.navLabels.inventory, icon: Package },
    { id: 'notifications', label: t.navLabels.notifications, icon: Bell },
    { id: 'settings', label: t.navLabels.settings, icon: Settings },
    { id: 'admin', label: t.navLabels.admin, icon: Shield, adminOnly: true },
  ];

  const visibleNavItems = navItems.filter((item) => {
    if (item.adminOnly && user?.role !== 'admin') return false;
    if (user?.role === 'customer' && !CUSTOMER_ALLOWED_ROUTES.has(item.id)) return false;
    return true;
  });

  const pendingOfflineCount = tasks.filter((tItem) => tItem.offlinePendingSync).length;

  const mobileQuickTabs =
    user?.role === 'customer'
      ? [
          { id: 'marketplace' as AppRoute, label: 'Market', icon: Store },
          { id: 'mandi' as AppRoute, label: 'Mandi', icon: TrendingUp },
          { id: 'ai-talk' as AppRoute, label: 'Aarav AI', icon: AudioLines },
          { id: 'settings' as AppRoute, label: 'Profile', icon: Settings },
        ]
      : [
          { id: 'dashboard' as AppRoute, label: 'Today', icon: LayoutDashboard },
          { id: 'land-map' as AppRoute, label: 'Land Map', icon: MapPin },
          { id: 'ai-talk' as AppRoute, label: 'Aarav AI', icon: AudioLines },
          { id: 'marketplace' as AppRoute, label: 'Market', icon: Store },
        ];

  return (
    <>
      {!introDone && <IntroSplash onComplete={handleIntroComplete} />}

      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 bg-amber-50 border-b border-amber-300 text-amber-900 px-4 py-2 text-xs flex flex-wrap items-center justify-center gap-2 text-center"
        >
          <span>Google Maps Demo Quota reached — some map tiles may display an error overlay.</span>
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noreferrer"
            className="font-semibold underline hover:text-amber-950"
          >
            Learn how to configure your Google Cloud API key
          </a>
        </div>
      )}

      <OfflineIndicator pendingSyncCount={pendingOfflineCount} offlineLabel={t.offlineBanner} />

      {authModal && (
        <AuthOnboardingModal
          initialMode={authModal}
          existingUser={user}
          initialLanguage={language}
          onChangeLanguage={handleLanguageChange}
          onClose={() => {
            pendingTargetRouteRef.current = null;
            setAuthModal(null);
          }}
          onSuccess={async () => {
            setAuthModal(null);
            await loadWorkspace(true);
          }}
        />
      )}

      {route === 'landing' || !user ? (
        <LandingPage
          language={language}
          onChangeLanguage={handleLanguageChange}
          weather={weather}
          isAuthenticated={Boolean(user)}
          onOpenAuth={(m) => {
            pendingTargetRouteRef.current = null;
            setAuthModal(m || 'login');
          }}
          onGoToDashboard={() => setRoute(user?.role === 'customer' ? 'marketplace' : 'dashboard')}
          onOpenMarket={handleOpenMarketFromLanding}
          onOpenLandAdviser={handleOpenLandAdviserFromLanding}
          onOpenTutorials={handleOpenTutorialsFromLanding}
          onOpenKnowledge={handleOpenKnowledgeFromLanding}
          onOpenEmailScanner={handleOpenEmailScannerFromLanding}
        />
      ) : (
        <div className="min-h-screen bg-[#FAF9F4] text-[#1E2822] flex">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-[#133427]/12 bg-white sticky top-0 h-screen">
            <div className="px-5 py-4 border-b border-[#133427]/10">
              <AnimatedLogo onClick={() => setRoute('landing')} />
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Workspace navigation">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRoute(item.id)}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#133427] text-[#FAF9F4] border-r-2 border-[#C89F47]'
                        : 'text-[#1E2822]/80 hover:bg-[#DCE8D5]/55 hover:text-[#133427]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E5C77B]' : ''}`} aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-3 border-t border-[#1F4D3A]/10 space-y-2">
              <button
                type="button"
                onClick={() => setRoute('landing')}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#1F4D3A] hover:bg-[#F8F6EF] cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Public Homepage</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#C9784A] hover:bg-[#C9784A]/10 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>

          {/* Main Workspace Column */}
          <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
            {/* Workspace Top Bar */}
            <header className="sticky top-0 z-30 border-b border-[#133427]/12 bg-[#FAF9F4]/95 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setSidebarOpen((v) => !v)}
                  aria-label="Open navigation menu"
                  className="lg:hidden rounded-lg p-1.5 text-[#133427] hover:bg-[#DCE8D5]/60"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <span className="text-xs sm:text-sm font-semibold text-[#133427] truncate">
                  KISAN SETU / {visibleNavItems.find((n) => n.id === route)?.label || 'Workspace'}
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <PWAInstallButton compact />
                <select
                  aria-label="Workspace language"
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value as Language)}
                  className="rounded-lg border border-[#133427]/20 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#133427] max-w-[180px]"
                >
                  <LanguageOptGroups />
                </select>
                <button
                  type="button"
                  onClick={() => setRoute('settings')}
                  className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-[#1F4D3A]/20 bg-white px-2.5 py-1 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 whitespace-nowrap cursor-pointer"
                >
                  {user.photoUrl ? (
                    <img
                      src={user.photoUrl}
                      alt={user.name}
                      className="h-6 w-6 rounded-full object-cover"
                    />
                  ) : (
                    <span className="h-6 w-6 rounded-full bg-[#1F4D3A] text-white text-[10px] font-bold flex items-center justify-center">
                      {user.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span>{user.name}</span>
                </button>
              </div>
            </header>

            {/* Mobile Slide-Over Menu */}
            {sidebarOpen && (
              <div className="lg:hidden fixed inset-0 z-50 flex bg-black/50">
                <div className="w-72 bg-white h-full flex flex-col p-4 overflow-y-auto">
                  <div className="flex items-center justify-between pb-3 border-b border-[#1F4D3A]/10">
                    <AnimatedLogo onClick={() => { setSidebarOpen(false); setRoute('landing'); }} />
                    <button type="button" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
                      <X className="w-5 h-5 text-[#1F4D3A]" />
                    </button>
                  </div>
                  <div className="mt-3 space-y-1 flex-1">
                    {visibleNavItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setRoute(item.id);
                            setSidebarOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold ${
                            route === item.id ? 'bg-[#1F4D3A] text-white' : 'text-[#1F4D3A]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-4 w-full rounded-lg border border-[#C9784A] py-2 text-xs font-semibold text-[#C9784A]"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            )}

            {/* Main Viewport */}
            <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6">
              {workspaceError && (
                <div
                  role="alert"
                  className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C9784A]/40 bg-[#C9784A]/12 px-4 py-3 text-xs text-[#8B4722]"
                >
                  <span>{workspaceError}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void loadWorkspace(false)}
                      className="rounded-lg bg-[#8B4722] px-2.5 py-1 font-semibold text-white hover:bg-[#733A1A] cursor-pointer"
                    >
                      Retry Sync
                    </button>
                    <button
                      type="button"
                      onClick={() => setWorkspaceError(null)}
                      className="rounded-lg border border-[#8B4722]/30 px-2 py-1 font-semibold text-[#8B4722] hover:bg-white/60 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
              {workspaceLoading ? (
                <LoadingAnimation label="Loading your KISAN SETU workspace..." />
              ) : (
                <PageTransition routeKey={route}>
                  {route === 'dashboard' && (
                    <FarmerDashboard
                      user={user}
                      language={language}
                      fields={fields}
                      tasks={tasks}
                      expenses={expenses}
                      revenues={revenues}
                      soilRecords={soilRecords}
                      notifications={notifications}
                      weather={weather}
                      onNavigate={setRoute}
                      onToggleTask={handleToggleTask}
                    />
                  )}
                  {route === 'assistant' && (
                    <AIAssistantView
                      user={user}
                      language={language}
                      onChangeLanguage={handleLanguageChange}
                    />
                  )}
                  {route === 'ai-talk' && (
                    <AaravTalkingView
                      user={user}
                      language={language}
                    />
                  )}
                  {route === 'email-scanner' && (
                    <EmailScannerView
                      language={language}
                      emailScans={emailScans}
                      onScanCreated={(rep) => setEmailScans((p) => [rep, ...p])}
                      onScanDeleted={(id) => setEmailScans((p) => p.filter((x) => x.id !== id))}
                    />
                  )}
                  {route === 'land-map' && (
                    <LandMapEvidenceView
                      user={user}
                      language={language}
                      parcels={landParcels}
                      mapsQuotaExceeded={mapsQuotaExceeded}
                      onAddParcel={(parcel) => setLandParcels((p) => [parcel, ...p])}
                      onDeleteParcel={(id) => setLandParcels((p) => p.filter((x) => x.id !== id))}
                    />
                  )}
                  {route === 'land-adviser' && (
                    <LandAdviserView
                      user={user}
                      language={language}
                      reports={landReports}
                      onReportCreated={(rep) => setLandReports((p) => [rep, ...p])}
                      onDeleteReport={(id) => setLandReports((p) => p.filter((x) => x.id !== id))}
                    />
                  )}
                  {route === 'doctor' && (
                    <AICropDoctorView
                      language={language}
                      reports={diseaseReports}
                      onReportCreated={(rep) => setDiseaseReports((p) => [rep, ...p])}
                    />
                  )}
                  {(route === 'crops' || route === 'soil') && (
                    <CropPlannerSoilView
                      mode={route}
                      user={user}
                      soilRecords={soilRecords}
                      irrigationLogs={irrigationLogs}
                      onAddSoil={(r) => setSoilRecords((p) => [r, ...p])}
                      onDeleteSoil={(id) => setSoilRecords((p) => p.filter((x) => x.id !== id))}
                      onOpenLandAdviser={() => setRoute('land-adviser')}
                    />
                  )}
                  {(route === 'weather' || route === 'irrigation') && (
                    <WeatherIrrigationView
                      mode={route}
                      weather={weather}
                      weatherLoading={weatherLoading}
                      weatherError={weatherError}
                      onSelectLocation={fetchWeather}
                      irrigationLogs={irrigationLogs}
                      onAddIrrigation={(l) => setIrrigationLogs((p) => [l, ...p])}
                      onDeleteIrrigation={(id) => setIrrigationLogs((p) => p.filter((x) => x.id !== id))}
                    />
                  )}
                  {route === 'motor-pump' && (
                    <WifiMotorPumpView
                      fields={fields}
                      pumps={pumps}
                      pumpLogs={pumpLogs}
                      onPumpAdded={(pump) => setPumps((p) => [pump, ...p])}
                      onPumpUpdated={(pump, log) => {
                        setPumps((p) => p.map((x) => (x.id === pump.id ? pump : x)));
                        if (log) setPumpLogs((l) => [log, ...l].slice(0, 40));
                      }}
                      onPumpDeleted={(id) => {
                        setPumps((p) => p.filter((x) => x.id !== id));
                        setPumpLogs((l) => l.filter((x) => x.pumpId !== id));
                      }}
                      onNavigate={setRoute}
                    />
                  )}
                  {route === 'calendar' && (
                    <CalendarTasksView
                      tasks={tasks}
                      onAddTask={(tsk) => setTasks((p) => [tsk, ...p])}
                      onToggleTask={handleToggleTask}
                      onDeleteTask={handleDeleteTask}
                    />
                  )}
                  {(route === 'fertilizer' || route === 'pests') && (
                    <FertilizerSeedsPestView
                      mode={route}
                      fertilizerRecords={fertilizerRecords}
                      seedRecords={seedRecords}
                      pestRecords={pestRecords}
                      onAddFertilizer={(r) => setFertilizerRecords((p) => [r, ...p])}
                      onDeleteFertilizer={(id) => setFertilizerRecords((p) => p.filter((x) => x.id !== id))}
                      onAddSeed={(r) => setSeedRecords((p) => [r, ...p])}
                      onAddPest={(r) => setPestRecords((p) => [r, ...p])}
                    />
                  )}
                  {route === 'finance' && (
                    <FarmFinanceView
                      expenses={expenses}
                      revenues={revenues}
                      onAddExpense={(e) => setExpenses((p) => [e, ...p])}
                      onDeleteExpense={(id) => setExpenses((p) => p.filter((x) => x.id !== id))}
                      onAddRevenue={(r) => setRevenues((p) => [r, ...p])}
                      onDeleteRevenue={(id) => setRevenues((p) => p.filter((x) => x.id !== id))}
                    />
                  )}
                  {(route === 'mandi' || route === 'marketplace' || route === 'machinery') && (
                    <EconomyMarketView
                      mode={route}
                      user={user}
                      listings={marketplace}
                      equipment={equipment}
                      bookings={bookings}
                      onAddListing={(l) => setMarketplace((p) => [l, ...p])}
                      onUpdateListing={(l) => setMarketplace((p) => p.map((x) => (x.id === l.id ? l : x)))}
                      onDeleteListing={(id) => setMarketplace((p) => p.filter((x) => x.id !== id))}
                      onAddBooking={(b) => setBookings((p) => [b, ...p])}
                      onCancelBooking={(id) =>
                        setBookings((p) => p.map((b) => (b.id === id ? { ...b, status: 'Cancelled' } : b)))
                      }
                      onUpdateUser={setUser}
                    />
                  )}
                  {(route === 'schemes' || route === 'insurance') && (
                    <SchemesInsuranceView mode={route} />
                  )}
                  {(route === 'knowledge' || route === 'community') && (
                    <KnowledgeCommunityView
                      mode={route}
                      user={user}
                      language={language}
                      posts={communityPosts}
                      appointments={appointments}
                      successStories={successStories}
                      onAddPost={(p) => setCommunityPosts((prev) => [p, ...prev])}
                      onUpdatePost={(p) => setCommunityPosts((prev) => prev.map((x) => (x.id === p.id ? p : x)))}
                      onAddAppointment={(a) => setAppointments((prev) => [a, ...prev])}
                      onAddSuccessStory={(st) => setSuccessStories((prev) => [st, ...prev])}
                      onNavigate={setRoute}
                    />
                  )}
                  {route === 'tutorials' && (
                    <VideosTutorialsView language={language} onNavigate={setRoute} />
                  )}
                  {(route === 'farm' || route === 'livestock' || route === 'inventory') && (
                    <FarmLandLivestockInventoryView
                      mode={route}
                      fields={fields}
                      livestock={livestock}
                      inventory={inventory}
                      onAddField={(f) => setFields((p) => [f, ...p])}
                      onDeleteField={(id) => setFields((p) => p.filter((x) => x.id !== id))}
                      onAddLivestock={(l) => setLivestock((p) => [l, ...p])}
                      onDeleteLivestock={(id) => setLivestock((p) => p.filter((x) => x.id !== id))}
                      onAddInventory={(i) => setInventory((p) => [i, ...p])}
                      onDeleteInventory={(id) => setInventory((p) => p.filter((x) => x.id !== id))}
                    />
                  )}
                  {(route === 'notifications' || route === 'settings' || route === 'admin') && (
                    <SettingsNotificationsAdminView
                      mode={route}
                      user={user}
                      language={language}
                      notifications={notifications}
                      onChangeLanguage={handleLanguageChange}
                      onUpdateUser={setUser}
                      onMarkNotificationRead={(id) =>
                        setNotifications((p) => p.map((n) => (n.id === id ? { ...n, read: true } : n)))
                      }
                      onAccountDeleted={handleLogout}
                    />
                  )}
                </PageTransition>
              )}
            </main>
          </div>

          {/* Mobile Bottom Navigation Bar (compact < 64px height) */}
          <nav
            aria-label="Mobile quick navigation"
            className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#1F4D3A]/12 bg-white px-2 py-1.5 flex items-center justify-around"
          >
            {mobileQuickTabs.map((tab) => {
              const Icon = tab.icon;
              const active = route === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setRoute(tab.id);
                    setMobileMoreOpen(false);
                  }}
                  className={`flex flex-col items-center gap-0.5 px-2.5 py-1 text-[11px] font-semibold ${
                    active ? 'text-[#1F4D3A]' : 'text-[#27332C]/65'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMoreOpen((v) => !v)}
              className="flex flex-col items-center gap-0.5 px-2.5 py-1 text-[11px] font-semibold text-[#1F4D3A]"
            >
              <Menu className="w-4 h-4" />
              <span>More</span>
            </button>
          </nav>

          {/* Mobile More Sheet */}
          {mobileMoreOpen && (
            <div className="lg:hidden fixed inset-0 z-40 bg-black/40 flex items-end">
              <div className="w-full rounded-t-2xl bg-white p-5 max-h-[75vh] overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-[#1F4D3A]/10">
                  <h2 className="font-display text-base font-bold text-[#1F4D3A]">All KISAN SETU Tools</h2>
                  <button
                    type="button"
                    onClick={() => setMobileMoreOpen(false)}
                    aria-label="Close tools menu"
                    className="rounded-lg p-1 text-[#1F4D3A] hover:bg-[#DCE8D5]/60"
                  >
                    <X className="w-5 h-5 text-[#1F4D3A]" />
                  </button>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  {visibleNavItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setRoute(item.id);
                          setMobileMoreOpen(false);
                        }}
                        className="flex flex-col items-center gap-1.5 rounded-xl border border-[#1F4D3A]/12 bg-[#F8F6EF]/60 p-3 text-center text-[11px] font-semibold text-[#1F4D3A]"
                      >
                        <Icon className="w-4 h-4" />
                        <span className="leading-tight">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
