import React from 'react';
import {
  Camera,
  CloudSun,
  Sprout,
  TrendingUp,
  Wallet,
  Landmark,
  Bot,
  TestTube,
  CheckCircle2,
  ArrowRight,
  Bell,
  Compass,
  MapPin,
  AudioLines,
  Wifi,
  Video,
  MailCheck,
} from 'lucide-react';
import type {
  AppNotification,
  AppRoute,
  ExpenseRecord,
  FarmField,
  FarmTask,
  FarmerProfile,
  Language,
  RevenueRecord,
  SoilRecord,
  WeatherData,
} from '../../types/agri';
import { getTranslations } from '../../data/translations';
import {
  calculateFinanceSummary,
  generateTodayRecommendations,
  getCropLifecycleStage,
} from '../../utils/agriLogic';
import { AnimatedCounter } from '../animations/AnimatedCounter';
import { AnimatedCard } from '../animations/AnimatedCard';
import { WeatherAnimation } from '../animations/WeatherAnimation';
import { CropGrowthTimeline } from '../animations/CropGrowthTimeline';

interface FarmerDashboardProps {
  user: FarmerProfile;
  language: Language;
  fields: FarmField[];
  tasks: FarmTask[];
  expenses: ExpenseRecord[];
  revenues: RevenueRecord[];
  soilRecords: SoilRecord[];
  notifications: AppNotification[];
  weather: WeatherData | null;
  onNavigate: (route: AppRoute) => void;
  onToggleTask: (taskId: string) => void;
}

export const FarmerDashboard: React.FC<FarmerDashboardProps> = ({
  user,
  language,
  fields,
  tasks,
  expenses,
  revenues,
  soilRecords,
  notifications,
  weather,
  onNavigate,
  onToggleTask,
}) => {
  const t = getTranslations(language);
  const finance = calculateFinanceSummary(expenses, revenues);
  const recommendations = generateTodayRecommendations(user, fields, weather, tasks, soilRecords);
  const primaryField = fields[0];
  const primaryLifecycle = primaryField
    ? getCropLifecycleStage(primaryField.sowingDate, primaryField.expectedHarvestDays)
    : null;

  const quickActions: { label: string; route: AppRoute; icon: React.ComponentType<any> }[] = [
    { label: 'Wi-Fi Motor Pump', route: 'motor-pump', icon: Wifi },
    { label: 'Videos & Tutorials', route: 'tutorials', icon: Video },
    { label: 'Talk to Krishi Guru Aarav', route: 'ai-talk', icon: AudioLines },
    { label: 'Mark Land & Evidence', route: 'land-map', icon: MapPin },
    { label: 'AI Land Adviser', route: 'land-adviser', icon: Compass },
    { label: 'Identify Crop Disease', route: 'doctor', icon: Camera },
    { label: 'Ask AI Assistant', route: 'assistant', icon: Bot },
    { label: 'Check Weather', route: 'weather', icon: CloudSun },
    { label: 'Test & Log Soil', route: 'soil', icon: TestTube },
    { label: 'Crop Recommendations', route: 'crops', icon: Sprout },
    { label: 'Direct Crop Market', route: 'marketplace', icon: TrendingUp },
    { label: 'Email Scam Scanner', route: 'email-scanner', icon: MailCheck },
    { label: 'Calculate Farm Costs', route: 'finance', icon: Wallet },
    { label: 'Find Govt Schemes', route: 'schemes', icon: Landmark },
  ];

  const pendingTasks = tasks.filter((x) => !x.completed);
  const unreadNotifications = notifications.filter((n) => !n.read);

  return (
    <div className="space-y-6">
      {/* Header Welcome Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8B674A]">
            {user.district}, {user.state} {user.village ? `· ${user.village}` : ''} · Verified Private Farm Workspace
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#1F4D3A]">
            Namaste, {user.name}
          </h1>
          <p className="text-sm text-[#27332C]/75">{t.dashboardWelcome}</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('ai-talk')}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1F4D3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163829] transition-colors cursor-pointer"
        >
          <AudioLines className="w-4 h-4 text-[#E5C77B]" />
          <span>Talk to Krishi Guru Aarav</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <AnimatedCard className="p-4">
          <p className="text-xs font-medium text-[#8B674A]">Total Farm Area</p>
          <p className="mt-1.5 text-2xl font-bold text-[#1F4D3A]">
            <AnimatedCounter value={user.landArea} decimals={1} />{' '}
            <span className="text-sm font-normal text-[#27332C]/70">{user.landUnit}</span>
          </p>
          <p className="mt-1 text-[11px] text-[#27332C]/65">{fields.length} registered field(s)</p>
        </AnimatedCard>

        <AnimatedCard className="p-4">
          <p className="text-xs font-medium text-[#8B674A]">Active Crops</p>
          <p className="mt-1.5 text-2xl font-bold text-[#1F4D3A]">
            <AnimatedCounter value={fields.length || user.mainCrops.length} />
          </p>
          <p className="mt-1 text-[11px] text-[#27332C]/65 truncate">
            {fields.map((f) => f.currentCrop).join(', ') || user.mainCrops.join(', ') || 'No crops added'}
          </p>
        </AnimatedCard>

        <AnimatedCard className="p-4">
          <p className="text-xs font-medium text-[#8B674A]">Recorded Expenses</p>
          <p className="mt-1.5 text-2xl font-bold text-[#1F4D3A]">
            <AnimatedCounter value={finance.totalExpenses} prefix="₹" />
          </p>
          <p className="mt-1 text-[11px] text-[#27332C]/65">{expenses.length} ledger entries</p>
        </AnimatedCard>

        <AnimatedCard className="p-4">
          <p className="text-xs font-medium text-[#8B674A]">Estimated Net Profit</p>
          <p className={`mt-1.5 text-2xl font-bold ${finance.estimatedProfit >= 0 ? 'text-[#1F4D3A]' : 'text-[#C9784A]'}`}>
            <AnimatedCounter value={finance.estimatedProfit} prefix="₹" />
          </p>
          <p className="mt-1 text-[11px] text-[#27332C]/65">Est. revenue minus recorded costs</p>
        </AnimatedCard>
      </div>

      {/* Prominent MY FARM TODAY + Weather Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#1F4D3A]/10">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1F4D3A]">{t.myFarmToday}</h2>
              <p className="text-xs text-[#27332C]/70">
                Actionable priorities tailored to your crops, tasks, and district weather.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="text-xs font-semibold text-[#1F4D3A] hover:underline cursor-pointer"
            >
              Manage Calendar →
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {recommendations.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#1F4D3A]/10 bg-[#F8F6EF]/70 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                    <span className={rec.priority === 'high' ? 'text-[#C9784A] font-semibold' : 'text-[#1F4D3A]'}>
                      {rec.priority === 'high' ? 'Priority Action' : 'Daily Check'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#8B674A]">{rec.basis}</span>
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-[#1F4D3A]">{rec.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#27332C]/80">{rec.detail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(rec.actionRoute)}
                  className="inline-flex items-center gap-1 self-start sm:self-center rounded-lg border border-[#1F4D3A]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Review</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Live District Weather & Alerts */}
        <div className="lg:col-span-4 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Today&apos;s Weather</h2>
              <button
                type="button"
                onClick={() => onNavigate('weather')}
                className="text-xs font-semibold text-[#1F4D3A] hover:underline cursor-pointer"
              >
                7-Day Forecast
              </button>
            </div>

            {weather ? (
              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <WeatherAnimation
                    weatherCode={weather.current.weatherCode}
                    windSpeed={weather.current.windSpeed}
                    precipitationProb={weather.current.precipitationProb}
                    isDay={weather.current.isDay}
                  />
                  <div className="text-right">
                    <p className="font-mono text-3xl font-bold text-[#1F4D3A] tabular-nums">
                      <AnimatedCounter value={Math.round(weather.current.temperature)} suffix="°C" />
                    </p>
                    <p className="text-xs text-[#27332C]/70">Humidity {weather.current.humidity}%</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs rounded-xl bg-[#F8F6EF] p-3 border border-[#1F4D3A]/10">
                  <div>
                    <span className="text-[#8B674A]">Sunrise</span>
                    <p className="font-mono font-semibold text-[#1F4D3A]">
                      {weather.sunrise ? weather.sunrise.slice(-5) : '--:--'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#8B674A]">Sunset</span>
                    <p className="font-mono font-semibold text-[#1F4D3A]">
                      {weather.sunset ? weather.sunset.slice(-5) : '--:--'}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-[#27332C]/65">
                  {weather.locationName} · {weather.source}
                  {weather.isCached ? ' (Cached offline copy)' : ''}
                </p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-[#27332C]/70">Loading live district forecast...</p>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-[#1F4D3A]/10">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F4D3A]">
                <Bell className="w-3.5 h-3.5 text-[#C9784A]" />
                <span>{unreadNotifications.length} unread alert(s)</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="font-semibold text-[#8B674A] hover:underline cursor-pointer"
              >
                View all
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Active Crop Lifecycle Timeline */}
      {primaryField && primaryLifecycle && (
        <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-lg font-bold text-[#1F4D3A]">
              Crop Lifecycle Progress · {primaryField.name}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('farm')}
              className="text-xs font-semibold text-[#1F4D3A] hover:underline cursor-pointer"
            >
              All Fields →
            </button>
          </div>
          <CropGrowthTimeline
            activeStage={primaryLifecycle.stage}
            cropName={`${primaryField.currentCrop} (${primaryField.area} ${primaryField.unit})`}
            daysElapsed={primaryLifecycle.daysElapsed}
            progressPercent={primaryLifecycle.progressPercent}
          />
        </div>
      )}

      {/* Quick Actions + Pending Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Quick Actions</h2>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.route}
                  type="button"
                  onClick={() => onNavigate(act.route)}
                  className="flex flex-col items-start gap-2 rounded-xl border border-[#1F4D3A]/12 bg-[#F8F6EF]/60 p-3.5 text-left hover:border-[#6DAB72] hover:bg-[#DCE8D5]/40 transition-colors cursor-pointer"
                >
                  <Icon className="w-5 h-5 text-[#1F4D3A]" aria-hidden="true" />
                  <span className="text-xs font-semibold text-[#1F4D3A] leading-snug">{act.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Pending Farm Tasks</h2>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="text-xs font-semibold text-[#1F4D3A] hover:underline cursor-pointer"
            >
              Add Task
            </button>
          </div>
          {pendingTasks.length === 0 ? (
            <p className="mt-4 text-sm text-[#27332C]/70">
              All scheduled tasks are complete. Add upcoming sowing, irrigation, or fertilizer reminders in Crop Calendar.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {pendingTasks.slice(0, 4).map((task) => (
                <li
                  key={task.id}
                  className="flex items-start gap-3 rounded-xl border border-[#1F4D3A]/10 bg-[#F8F6EF]/60 p-3"
                >
                  <button
                    type="button"
                    aria-label={`Mark ${task.title} complete`}
                    onClick={() => onToggleTask(task.id)}
                    className="mt-0.5 text-[#1F4D3A]/50 hover:text-[#1F4D3A] cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#1F4D3A]">{task.title}</p>
                    <p className="text-[11px] text-[#8B674A]">
                      {task.fieldName} · {task.stage} · Due {task.dueDate}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
