import React, { useState } from 'react';
import { Droplets, Plus, Trash2, MapPin, RefreshCw } from 'lucide-react';
import type { IrrigationLog, WeatherData } from '../../types/agri';
import { INDIAN_LOCATIONS } from '../../data/agriReferenceData';
import { WeatherAnimation, describeWmoCode } from '../animations/WeatherAnimation';
import { AnimatedCounter } from '../animations/AnimatedCounter';
import { apiFetch } from '../../utils/apiClient';

interface WeatherIrrigationViewProps {
  mode: 'weather' | 'irrigation';
  weather: WeatherData | null;
  weatherLoading: boolean;
  weatherError: string | null;
  onSelectLocation: (lat: number, lon: number, name: string) => void;
  irrigationLogs: IrrigationLog[];
  onAddIrrigation: (log: IrrigationLog) => void;
  onDeleteIrrigation: (id: string) => void;
}

export const WeatherIrrigationView: React.FC<WeatherIrrigationViewProps> = ({
  mode,
  weather,
  weatherLoading,
  weatherError,
  onSelectLocation,
  irrigationLogs,
  onAddIrrigation,
  onDeleteIrrigation,
}) => {
  const [selectedLocKey, setSelectedLocKey] = useState('Karnal, Haryana');
  const [form, setForm] = useState({
    fieldName: 'North Canal Plot',
    crop: 'Wheat',
    date: new Date().toISOString().slice(0, 10),
    method: 'Drip' as IrrigationLog['method'],
    durationHours: 2,
    waterLitres: 14000,
    moisturePercent: 60,
    dataSource: 'manual' as IrrigationLog['dataSource'],
  });
  const [saving, setSaving] = useState(false);
  const [irrigationError, setIrrigationError] = useState<string | null>(null);

  const handleLocChange = (val: string) => {
    setSelectedLocKey(val);
    const match = INDIAN_LOCATIONS.find((l) => `${l.district}, ${l.state}` === val);
    if (match) {
      onSelectLocation(match.lat, match.lon, `${match.district}, ${match.state}`);
    }
  };

  const handleSaveIrrigation = async (e: React.FormEvent) => {
    e.preventDefault();
    setIrrigationError(null);
    setSaving(true);
    try {
      const res = await apiFetch<{ item: IrrigationLog }>('/api/irrigation', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      onAddIrrigation(res.item);
    } catch (err: any) {
      setIrrigationError(err.message || 'Unable to save irrigation event.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteIrrigation = async (id: string) => {
    setIrrigationError(null);
    try {
      await apiFetch(`/api/irrigation/${id}`, { method: 'DELETE' });
      onDeleteIrrigation(id);
    } catch (err: any) {
      setIrrigationError(err.message || 'Unable to delete irrigation log.');
    }
  };

  if (mode === 'irrigation') {
    const totalLitres = irrigationLogs.reduce((acc, l) => acc + l.waterLitres, 0);
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Smart Irrigation Management</h1>
          <p className="text-sm text-[#27332C]/75">
            Track irrigation schedules, manual soil moisture checks, and water conservation metrics. Measured logs and estimates are clearly distinguished.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-[#1F4D3A]/15 bg-white p-4">
            <p className="text-xs font-medium text-[#8B674A]">Logged Water Volume</p>
            <p className="mt-1 text-2xl font-bold text-[#1F4D3A]">
              <AnimatedCounter value={totalLitres} suffix=" L" />
            </p>
          </div>
          <div className="rounded-xl border border-[#1F4D3A]/15 bg-white p-4">
            <p className="text-xs font-medium text-[#8B674A]">Rain Delay Check</p>
            <p className="mt-1 text-sm font-bold text-[#1F4D3A]">
              {weather && weather.current.precipitationProb >= 55
                ? `Hold irrigation (${weather.current.precipitationProb}% rain likely)`
                : 'Proceed per root-zone moisture'}
            </p>
          </div>
          <div className="rounded-xl border border-[#1F4D3A]/15 bg-white p-4">
            <p className="text-xs font-medium text-[#8B674A]">Drip vs Flood Conservation</p>
            <p className="mt-1 text-xs text-[#27332C]/80 leading-relaxed">
              Drip emitters reduce evaporation loss by ~35–50% compared to open furrow flooding.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSaveIrrigation} className="lg:col-span-5 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Log Irrigation Event</h2>
            {irrigationError && <p className="text-xs font-medium text-[#C9784A]">{irrigationError}</p>}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Field</label>
                <input
                  type="text"
                  required
                  value={form.fieldName}
                  onChange={(e) => setForm((p) => ({ ...p, fieldName: e.target.value }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Crop</label>
                <input
                  type="text"
                  required
                  value={form.crop}
                  onChange={(e) => setForm((p) => ({ ...p, crop: e.target.value }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Method</label>
                <select
                  value={form.method}
                  onChange={(e) => setForm((p) => ({ ...p, method: e.target.value as any }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                >
                  <option value="Drip">Drip</option>
                  <option value="Sprinkler">Sprinkler</option>
                  <option value="Flood">Flood / Furrow</option>
                  <option value="Rainfed">Rainfed</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Data Source</label>
                <select
                  value={form.dataSource}
                  onChange={(e) => setForm((p) => ({ ...p, dataSource: e.target.value as any }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                >
                  <option value="manual">Manual Entry</option>
                  <option value="sensor">IoT Sensor Reading</option>
                  <option value="estimated">Estimated Volume</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Duration (Hours)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={form.durationHours}
                  onChange={(e) => setForm((p) => ({ ...p, durationHours: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Volume (Litres)</label>
                <input
                  type="number"
                  step="500"
                  min="100"
                  value={form.waterLitres}
                  onChange={(e) => setForm((p) => ({ ...p, waterLitres: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Soil Moisture (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={form.moisturePercent}
                  onChange={(e) => setForm((p) => ({ ...p, moisturePercent: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1F4D3A] py-2.5 text-sm font-semibold text-white hover:bg-[#163829] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{saving ? 'Logging...' : 'Record Irrigation'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5">
            <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Irrigation History</h2>
            <div className="mt-3 divide-y divide-[#1F4D3A]/10">
              {irrigationLogs.map((log) => (
                <div key={log.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-start gap-2.5">
                    <Droplets className="w-4 h-4 text-[#1F4D3A] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-[#1F4D3A]">
                        {log.fieldName} · {log.crop} ({log.method})
                      </p>
                      <p className="text-[#8B674A] font-mono tabular-nums">
                        {log.date} · {log.durationHours}h · {log.waterLitres.toLocaleString('en-IN')} L · Source: {log.dataSource}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteIrrigation(log.id)}
                    aria-label={`Delete irrigation log ${log.id}`}
                    className="p-1.5 text-[#27332C]/60 hover:text-[#C9784A] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Weather Intelligence</h1>
          <p className="text-sm text-[#27332C]/75">
            Real-time meteorological data and 7-day forecast from Open-Meteo for Indian agricultural districts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#1F4D3A]" />
          <select
            aria-label="Select district weather location"
            value={selectedLocKey}
            onChange={(e) => handleLocChange(e.target.value)}
            className="rounded-lg border border-[#1F4D3A]/20 bg-white px-3 py-2 text-xs font-semibold text-[#1F4D3A]"
          >
            {INDIAN_LOCATIONS.map((loc) => {
              const label = `${loc.district}, ${loc.state}`;
              return (
                <option key={label} value={label}>
                  {label}
                </option>
              );
            })}
          </select>
          <button
            type="button"
            onClick={() => handleLocChange(selectedLocKey)}
            aria-label="Refresh weather"
            className="rounded-lg border border-[#1F4D3A]/20 bg-white p-2 text-[#1F4D3A] hover:bg-[#DCE8D5]/50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${weatherLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {weatherError && (
        <div className="rounded-xl border border-[#C9784A]/40 bg-[#C9784A]/15 p-4 text-sm text-[#8B4722]">
          {weatherError}
        </div>
      )}

      {weather && (
        <>
          <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-6">
              <WeatherAnimation
                weatherCode={weather.current.weatherCode}
                windSpeed={weather.current.windSpeed}
                precipitationProb={weather.current.precipitationProb}
                isDay={weather.current.isDay}
              />
              <p className="mt-3 text-xs text-[#27332C]/70">
                Source: {weather.source} · Last updated {new Date(weather.fetchedAt).toLocaleString('en-IN')}
                {weather.isCached ? ' (Cached offline copy)' : ''}
              </p>
            </div>
            <div className="md:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="rounded-xl bg-[#F8F6EF] p-3">
                <p className="text-[11px] text-[#8B674A]">Temp</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#1F4D3A] tabular-nums">
                  {Math.round(weather.current.temperature)}°C
                </p>
              </div>
              <div className="rounded-xl bg-[#F8F6EF] p-3">
                <p className="text-[11px] text-[#8B674A]">Humidity</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#1F4D3A] tabular-nums">
                  {weather.current.humidity}%
                </p>
              </div>
              <div className="rounded-xl bg-[#F8F6EF] p-3">
                <p className="text-[11px] text-[#8B674A]">Wind</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#1F4D3A] tabular-nums">
                  {Math.round(weather.current.windSpeed)} km/h
                </p>
              </div>
              <div className="rounded-xl bg-[#F8F6EF] p-3">
                <p className="text-[11px] text-[#8B674A]">Rain Prob</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#1F4D3A] tabular-nums">
                  {weather.current.precipitationProb}%
                </p>
              </div>
            </div>
          </div>

          {/* 7-day Forecast */}
          <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#1F4D3A] mb-4">7-Day Agricultural Forecast</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {weather.daily.map((d) => {
                const desc = describeWmoCode(d.weatherCode);
                return (
                  <div key={d.date} className="rounded-xl border border-[#1F4D3A]/12 bg-[#F8F6EF]/60 p-3 text-center">
                    <p className="text-xs font-semibold text-[#1F4D3A]">
                      {new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}
                    </p>
                    <p className="mt-1 text-[11px] text-[#8B674A]">{desc.label}</p>
                    <p className="mt-2 font-mono text-sm font-bold text-[#1F4D3A] tabular-nums">
                      {Math.round(d.tempMax)}° / {Math.round(d.tempMin)}°
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-[#27332C]/70 tabular-nums">
                      Rain {d.precipitationProb}%
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
