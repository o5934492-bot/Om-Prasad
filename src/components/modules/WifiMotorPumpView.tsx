import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  Droplets,
  Play,
  Plus,
  Power,
  ShieldCheck,
  Trash2,
  Wifi,
} from 'lucide-react';
import type {
  AppRoute,
  FarmField,
  PumpControllerType,
  PumpDevice,
  PumpRunLog,
} from '../../types/agri';
import { apiFetch } from '../../utils/apiClient';
import {
  buildPumpCommandUrls,
  estimateLitresPerHour,
  estimateWaterPumpedLitres,
  formatPumpTimer,
  isPrivateLanEndpoint,
  validatePumpConfig,
} from '../../utils/pumpLogic';
import { GENERATED_IMAGES } from '../../data/agriReferenceData';
import { deletePumpFromFirestore, syncPumpToFirestore } from '../../lib/firebase';

interface WifiMotorPumpViewProps {
  fields: FarmField[];
  pumps: PumpDevice[];
  pumpLogs: PumpRunLog[];
  onPumpAdded: (pump: PumpDevice) => void;
  onPumpUpdated: (pump: PumpDevice, log?: PumpRunLog) => void;
  onPumpDeleted: (id: string) => void;
  onNavigate: (route: AppRoute) => void;
}

const ESP32_SKETCH_CODE = `// KISAN SETU — ESP32 / NodeMCU Wi-Fi Motor Pump Starter Sketch
// Wire GPIO 5 -> Opto-Isolated Relay -> 30A Starter Contactor Coil
#include <WiFi.h>
#include <WebServer.h>

const char* WIFI_SSID = "YOUR_FARM_WIFI_24GHZ";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
const int RELAY_PIN = 5;

WebServer server(80);
bool pumpRunning = false;

void sendCorsHeaders() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Pump-Token");
}

void handleRoot() {
  sendCorsHeaders();
  server.send(200, "application/json",
    String("{\\"device\\":\\"KISAN_SETU_PUMP\\",\\"running\\":") + (pumpRunning ? "true" : "false") + "}");
}

void handlePumpOn() {
  sendCorsHeaders();
  digitalWrite(RELAY_PIN, HIGH);
  pumpRunning = true;
  server.send(200, "application/json", "{\\"ok\\":true,\\"state\\":\\"running\\"}");
}

void handlePumpOff() {
  sendCorsHeaders();
  digitalWrite(RELAY_PIN, LOW);
  pumpRunning = false;
  server.send(200, "application/json", "{\\"ok\\":true,\\"state\\":\\"idle\\"}");
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, LOW);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) { delay(400); Serial.print("."); }
  Serial.print("\\nFarm Pump Ready at http://");
  Serial.println(WiFi.localIP());

  server.on("/", handleRoot);
  server.on("/status", handleRoot);
  server.on("/pump/on", handlePumpOn);
  server.on("/pump/off", handlePumpOff);
  server.onNotFound([]() { sendCorsHeaders(); server.send(204); });
  server.begin();
}

void loop() { server.handleClient(); }`;

export const WifiMotorPumpView: React.FC<WifiMotorPumpViewProps> = ({
  fields,
  pumps,
  pumpLogs,
  onPumpAdded,
  onPumpUpdated,
  onPumpDeleted,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<'control' | 'tutorial'>('control');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyPumpId, setBusyPumpId] = useState<string | null>(null);
  const [durationOverrides, setDurationOverrides] = useState<Record<string, number>>({});
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [copiedSketch, setCopiedSketch] = useState(false);

  const [form, setForm] = useState({
    name: '',
    fieldName: fields[0]?.name || 'North Borewell Plot',
    wifiSsid: '',
    controllerType: 'esp32-http' as PumpControllerType,
    endpointUrl: 'http://192.168.1.55',
    authToken: '',
    relayPin: 5,
    horsePower: 5,
    autoShutoffMinutes: 30,
    dryRunCutoffMins: 5,
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const stats = useMemo(() => {
    const runningPumps = pumps.filter((p) => p.status === 'running');
    const totalFlowLph = runningPumps.reduce(
      (sum, p) => sum + estimateLitresPerHour(p.horsePower),
      0,
    );
    const totalLoggedMinutes = pumps.reduce(
      (sum, p) => sum + (Number(p.totalRuntimeMinutes) || 0),
      0,
    );
    return {
      totalPumps: pumps.length,
      runningCount: runningPumps.length,
      totalFlowLph,
      totalLoggedMinutes,
    };
  }, [pumps]);

  const handlePairPump = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const check = validatePumpConfig({
      name: form.name,
      wifiSsid: form.wifiSsid,
      endpointUrl: form.endpointUrl,
      horsePower: Number(form.horsePower),
      autoShutoffMinutes: Number(form.autoShutoffMinutes),
      dryRunCutoffMins: Number(form.dryRunCutoffMins),
      relayPin: Number(form.relayPin),
    });

    if (!check.valid) {
      setStatusMessage({ type: 'err', text: check.error || 'Please verify pump configuration.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ item: PumpDevice }>('/api/pumps', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          fieldName: form.fieldName.trim() || 'Main Plot',
          wifiSsid: form.wifiSsid.trim(),
          controllerType: form.controllerType,
          endpointUrl: check.normalizedEndpoint,
          authToken: form.authToken.trim(),
          relayPin: check.normalizedRelayPin,
          horsePower: check.normalizedHp,
          autoShutoffMinutes: check.normalizedAutoShutoffMins,
          dryRunCutoffMins: check.normalizedDryRunMins,
        }),
      });
      onPumpAdded(res.item);
      try {
        await syncPumpToFirestore(res.item);
      } catch {
        // non-blocking
      }
      setForm((p) => ({ ...p, name: '', authToken: '' }));
      setStatusMessage({
        type: 'ok',
        text: `Paired "${res.item.name}" on Wi-Fi "${res.item.wifiSsid}" (${res.item.endpointUrl}).`,
      });
    } catch (err: any) {
      setStatusMessage({ type: 'err', text: err?.message || 'Unable to save pump configuration.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePumpCommand = async (pump: PumpDevice, action: 'start' | 'stop') => {
    setStatusMessage(null);
    setBusyPumpId(pump.id);

    let lanResult: { attempted: boolean; ok: boolean; statusText: string } | undefined;
    const cmd = buildPumpCommandUrls(pump, action);
    const isLan = isPrivateLanEndpoint(pump.endpointUrl);

    if (isLan) {
      try {
        const headers: Record<string, string> = {};
        if (pump.authToken) {
          headers.Authorization = `Bearer ${pump.authToken}`;
          headers['X-Pump-Token'] = pump.authToken;
        }
        const resp = await fetch(cmd.primaryUrl, {
          method: cmd.method,
          headers,
          signal: AbortSignal.timeout(2500),
        });
        lanResult = {
          attempted: true,
          ok: resp.ok,
          statusText: resp.ok
            ? `LAN HTTP ${resp.status} verified from ${pump.endpointUrl}`
            : `LAN endpoint returned HTTP ${resp.status}`,
        };
      } catch {
        // Try opaque no-cors ping in case local ESP32/Shelly lacks CORS headers
        try {
          await fetch(cmd.primaryUrl, {
            method: cmd.method,
            mode: 'no-cors',
            signal: AbortSignal.timeout(2200),
          });
          lanResult = {
            attempted: true,
            ok: true,
            statusText: `Dispatched direct farm Wi-Fi request to ${pump.endpointUrl} (add CORS headers to sketch for HTTP status readback).`,
          };
        } catch (err: any) {
          lanResult = {
            attempted: true,
            ok: false,
            statusText: `Local Wi-Fi controller at ${pump.endpointUrl} did not respond (${err?.name === 'TimeoutError' ? 'Timeout' : 'Ensure phone/PC is on farm Wi-Fi ' + pump.wifiSsid}).`,
          };
        }
      }
    }

    const durationMinutes =
      durationOverrides[pump.id] ?? pump.autoShutoffMinutes ?? 30;

    try {
      const res = await apiFetch<{
        item: PumpDevice;
        log: PumpRunLog;
        hardwareReachable: boolean;
      }>(`/api/pumps/${pump.id}/command`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          durationMinutes,
          lanResult,
        }),
      });
      onPumpUpdated(res.item, res.log);
      try {
        await syncPumpToFirestore(res.item);
      } catch {
        // non-blocking
      }
      setStatusMessage({
        type: 'ok',
        text: `${res.item.name} ${action === 'start' ? 'started' : 'stopped'} · ${res.item.lastDispatchNote || 'Updated'}`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'err',
        text: err?.message || `Unable to ${action} motor pump.`,
      });
    } finally {
      setBusyPumpId(null);
    }
  };

  const handleDeletePump = async (pumpId: string) => {
    setStatusMessage(null);
    try {
      await apiFetch(`/api/pumps/${pumpId}`, { method: 'DELETE' });
      onPumpDeleted(pumpId);
      try {
        await deletePumpFromFirestore(pumpId);
      } catch {
        // non-blocking
      }
      setStatusMessage({ type: 'ok', text: 'Wi-Fi motor pump removed.' });
    } catch (err: any) {
      setStatusMessage({ type: 'err', text: err?.message || 'Could not remove pump.' });
    }
  };

  const copySketch = async () => {
    try {
      await navigator.clipboard.writeText(ESP32_SKETCH_CODE);
      setCopiedSketch(true);
      window.setTimeout(() => setCopiedSketch(false), 2000);
    } catch {
      setCopiedSketch(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Mode Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#8B674A]">
            Smart Farm IoT · Direct Wi-Fi Relay &amp; Cloudflare Tunnel Support
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#133427]">
            Wi-Fi Motor Pump Controller
          </h1>
          <p className="mt-1 text-sm text-[#1E2822]/75 max-w-2xl">
            Pair your farm borewell or submersible motor starter over Wi-Fi, set automatic dry-run shutoff timers, and start or stop irrigation remotely.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#DCE8D5]/45">
            <button
              type="button"
              onClick={() => setActiveTab('control')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'control'
                  ? 'bg-white text-[#133427] shadow-xs'
                  : 'text-[#1E2822]/75 hover:text-[#133427]'
              }`}
            >
              Pump Controls ({pumps.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tutorial')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'tutorial'
                  ? 'bg-white text-[#133427] shadow-xs'
                  : 'text-[#1E2822]/75 hover:text-[#133427]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Setup Tutorial &amp; Wiring</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tutorials')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#133427]/25 bg-white px-3.5 py-2 text-xs font-semibold text-[#133427] hover:bg-[#DCE8D5]/50 whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-[#3E8E63]" />
            <span>Watch Video Guide</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#133427]/15 bg-white p-4">
          <p className="text-xs font-medium text-[#8B674A]">Paired Wi-Fi Pumps</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#133427] tabular-nums">
            {stats.totalPumps}
          </p>
        </div>
        <div className="rounded-2xl border border-[#133427]/15 bg-white p-4">
          <p className="text-xs font-medium text-[#8B674A]">Motors Running Now</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#3E8E63] tabular-nums">
            {stats.runningCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#133427]/15 bg-white p-4">
          <p className="text-xs font-medium text-[#8B674A]">Active Flow Estimate</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#133427] tabular-nums">
            {stats.totalFlowLph.toLocaleString('en-IN')} L/hr
          </p>
        </div>
        <div className="rounded-2xl border border-[#133427]/15 bg-white p-4">
          <p className="text-xs font-medium text-[#8B674A]">Total Logged Runtime</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#133427] tabular-nums">
            {stats.totalLoggedMinutes} min
          </p>
        </div>
      </div>

      {statusMessage && (
        <div
          role={statusMessage.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            statusMessage.type === 'err'
              ? 'border-[#C9784A]/45 bg-[#C9784A]/12 text-[#8B4722]'
              : 'border-[#3E8E63]/40 bg-[#DCE8D5]/60 text-[#133427]'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {activeTab === 'control' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Paired Pump Control Cards */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#133427]">
                  Connected Motor Pumps
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('tutorial')}
                  className="text-xs font-semibold text-[#8B674A] hover:underline cursor-pointer"
                >
                  Need ESP32 / Shelly wiring code? →
                </button>
              </div>

              {pumps.length === 0 ? (
                <div className="rounded-2xl border border-[#133427]/15 bg-white p-6 text-center space-y-2">
                  <Wifi className="w-8 h-8 text-[#3E8E63] mx-auto" aria-hidden="true" />
                  <p className="font-display text-base font-bold text-[#133427]">
                    No Wi-Fi Motor Pumps Paired Yet
                  </p>
                  <p className="text-xs text-[#1E2822]/75 max-w-md mx-auto">
                    Add your ESP32/NodeMCU IP (for example <code className="font-mono">http://192.168.1.55</code>), Shelly smart relay, or Cloudflare tunnel endpoint on the right to control your starter remotely.
                  </p>
                </div>
              ) : (
                pumps.map((pump) => {
                  const isRunning = pump.status === 'running';
                  const isLan = isPrivateLanEndpoint(pump.endpointUrl);
                  const endMs = pump.autoShutoffAt ? Date.parse(pump.autoShutoffAt) : NaN;
                  const startMs = pump.lastStartedAt ? Date.parse(pump.lastStartedAt) : NaN;
                  const remainingSecs =
                    isRunning && Number.isFinite(endMs)
                      ? Math.max(0, Math.floor((endMs - nowMs) / 1000))
                      : 0;
                  const elapsedSecs =
                    isRunning && Number.isFinite(startMs)
                      ? Math.max(0, Math.floor((nowMs - startMs) / 1000))
                      : 0;
                  const liveLitres = isRunning
                    ? estimateWaterPumpedLitres(pump.horsePower, elapsedSecs)
                    : 0;
                  const timerExpired = isRunning && Number.isFinite(endMs) && nowMs >= endMs;
                  const cmdBusy = busyPumpId === pump.id;

                  return (
                    <div
                      key={pump.id}
                      className={`rounded-2xl border bg-white p-5 space-y-4 ${
                        isRunning ? 'border-[#3E8E63] ring-1 ring-[#3E8E63]/35' : 'border-[#133427]/15'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-medium text-[#8B674A]">
                            {pump.fieldName} · Wi-Fi: {pump.wifiSsid} ·{' '}
                            {isLan ? 'Direct Farm LAN' : 'Cloud Tunnel'}
                          </p>
                          <h3 className="mt-0.5 font-display text-lg font-bold text-[#133427]">
                            {pump.name}
                          </h3>
                          <p className="mt-0.5 font-mono text-[11px] text-[#1E2822]/75">
                            {pump.endpointUrl} · GPIO {pump.relayPin} · {pump.horsePower} HP
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                              isRunning
                                ? 'bg-[#DCE8D5] text-[#133427] border-[#3E8E63]/40'
                                : 'bg-[#FAF9F4] text-[#8B674A] border-[#133427]/15'
                            }`}
                          >
                            {timerExpired
                              ? 'Timer Complete — Ready to Stop'
                              : isRunning
                                ? 'Motor Running'
                                : 'Motor Idle'}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleDeletePump(pump.id)}
                            aria-label={`Remove ${pump.name}`}
                            className="rounded-lg border border-[#133427]/15 p-1.5 text-[#8B674A] hover:text-[#C9784A] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Live Running Telemetry */}
                      {isRunning && (
                        <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#3E8E63]/30 bg-[#FAF9F4] p-3 text-xs">
                          <div>
                            <span className="text-[#8B674A]">Auto-Shutoff In</span>
                            <p className="mt-0.5 font-mono text-base font-bold text-[#133427] tabular-nums">
                              {formatPumpTimer(remainingSecs)}
                            </p>
                          </div>
                          <div>
                            <span className="text-[#8B674A]">Est. Water Pumped</span>
                            <p className="mt-0.5 font-mono text-base font-bold text-[#133427] tabular-nums">
                              {liveLitres.toLocaleString('en-IN')} L
                            </p>
                          </div>
                          <div>
                            <span className="text-[#8B674A]">Flow Rate</span>
                            <p className="mt-0.5 font-mono text-base font-bold text-[#3E8E63] tabular-nums">
                              {estimateLitresPerHour(pump.horsePower).toLocaleString('en-IN')} L/hr
                            </p>
                          </div>
                        </div>
                      )}

                      {pump.lastDispatchNote && (
                        <p className="text-[11px] text-[#1E2822]/75 border-t border-[#133427]/10 pt-2.5">
                          Last signal: {pump.lastDispatchNote}
                        </p>
                      )}

                      {/* Start / Stop Action Row */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-2 text-xs">
                          <label
                            htmlFor={`dur-${pump.id}`}
                            className="font-semibold text-[#133427]"
                          >
                            Run Timer (min)
                          </label>
                          <input
                            id={`dur-${pump.id}`}
                            type="number"
                            min={1}
                            max={360}
                            value={durationOverrides[pump.id] ?? pump.autoShutoffMinutes}
                            onChange={(e) =>
                              setDurationOverrides((prev) => ({
                                ...prev,
                                [pump.id]: Math.max(1, Number(e.target.value) || 1),
                              }))
                            }
                            className="w-20 rounded-lg border border-[#133427]/20 bg-[#FAF9F4] px-2.5 py-1.5 font-mono text-xs font-semibold text-[#133427] tabular-nums"
                          />
                        </div>

                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            disabled={cmdBusy || isRunning}
                            onClick={() => void handlePumpCommand(pump, 'start')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#133427] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C241C] disabled:opacity-45 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Power className="w-3.5 h-3.5 text-[#E5C77B]" />
                            <span>{cmdBusy && !isRunning ? 'Starting...' : 'Start Motor'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={cmdBusy}
                            onClick={() => void handlePumpCommand(pump, 'stop')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9784A] bg-white px-4 py-2 text-xs font-semibold text-[#C9784A] hover:bg-[#C9784A]/10 disabled:opacity-45 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{cmdBusy && isRunning ? 'Stopping...' : 'Stop Motor'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Pair New Wi-Fi Pump Form */}
            <form
              onSubmit={handlePairPump}
              className="lg:col-span-5 rounded-2xl border border-[#133427]/15 bg-white p-5 space-y-3.5 text-xs"
            >
              <div className="flex items-center gap-2 text-[#133427]">
                <Plus className="w-4 h-4 text-[#3E8E63]" />
                <h2 className="font-display text-lg font-bold">Pair New Wi-Fi Motor Pump</h2>
              </div>
              <p className="text-[#1E2822]/75">
                Enter your ESP32 / Shelly smart starter IP address or public tunnel URL so KISAN SETU can switch the relay directly.
              </p>

              <div>
                <label htmlFor="pump-name" className="block font-semibold text-[#133427] mb-1">
                  Pump Name
                </label>
                <input
                  id="pump-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. East Borewell 5HP Starter"
                  className="w-full rounded-lg border border-[#133427]/20 bg-[#FAF9F4]/60 px-3 py-2 text-sm text-[#133427]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pump-field" className="block font-semibold text-[#133427] mb-1">
                    Field Plot
                  </label>
                  <input
                    id="pump-field"
                    type="text"
                    list="pump-field-list"
                    value={form.fieldName}
                    onChange={(e) => setForm((p) => ({ ...p, fieldName: e.target.value }))}
                    className="w-full rounded-lg border border-[#133427]/20 bg-[#FAF9F4]/60 px-3 py-2 text-sm text-[#133427]"
                  />
                  <datalist id="pump-field-list">
                    {fields.map((f) => (
                      <option key={f.id} value={f.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label htmlFor="pump-ssid" className="block font-semibold text-[#133427] mb-1">
                    Farm Wi-Fi Name (SSID)
                  </label>
                  <input
                    id="pump-ssid"
                    type="text"
                    required
                    value={form.wifiSsid}
                    onChange={(e) => setForm((p) => ({ ...p, wifiSsid: e.target.value }))}
                    placeholder="e.g. Farm_JioFiber_2.4G"
                    className="w-full rounded-lg border border-[#133427]/20 bg-[#FAF9F4]/60 px-3 py-2 text-sm text-[#133427]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pump-ctrl" className="block font-semibold text-[#133427] mb-1">
                  Controller Firmware Type
                </label>
                <select
                  id="pump-ctrl"
                  value={form.controllerType}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, controllerType: e.target.value as PumpControllerType }))
                  }
                  className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm text-[#133427]"
                >
                  <option value="esp32-http">ESP32 / NodeMCU HTTP (/pump/on &amp; /pump/off)</option>
                  <option value="shelly-tasmota">Shelly / Smart Relay (/relay/0?turn=on)</option>
                  <option value="webhook">Custom HTTPS Webhook / Tunnel</option>
                </select>
              </div>

              <div>
                <label htmlFor="pump-url" className="block font-semibold text-[#133427] mb-1">
                  Controller IP Address or Tunnel URL
                </label>
                <input
                  id="pump-url"
                  type="text"
                  required
                  value={form.endpointUrl}
                  onChange={(e) => setForm((p) => ({ ...p, endpointUrl: e.target.value }))}
                  placeholder="http://192.168.1.55 or https://pump.trycloudflare.com"
                  className="w-full rounded-lg border border-[#133427]/20 bg-[#FAF9F4]/60 px-3 py-2 font-mono text-xs text-[#133427]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label htmlFor="pump-hp" className="block font-semibold text-[#133427] mb-1">
                    Motor HP
                  </label>
                  <input
                    id="pump-hp"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="50"
                    value={form.horsePower}
                    onChange={(e) => setForm((p) => ({ ...p, horsePower: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-[#133427]/20 bg-white px-2.5 py-2 font-mono text-xs text-[#133427]"
                  />
                </div>
                <div>
                  <label htmlFor="pump-pin" className="block font-semibold text-[#133427] mb-1">
                    GPIO Pin
                  </label>
                  <input
                    id="pump-pin"
                    type="number"
                    min="0"
                    max="39"
                    value={form.relayPin}
                    onChange={(e) => setForm((p) => ({ ...p, relayPin: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-[#133427]/20 bg-white px-2.5 py-2 font-mono text-xs text-[#133427]"
                  />
                </div>
                <div>
                  <label htmlFor="pump-shutoff" className="block font-semibold text-[#133427] mb-1">
                    Auto-Off (m)
                  </label>
                  <input
                    id="pump-shutoff"
                    type="number"
                    min="1"
                    max="360"
                    value={form.autoShutoffMinutes}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, autoShutoffMinutes: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-[#133427]/20 bg-white px-2.5 py-2 font-mono text-xs text-[#133427]"
                  />
                </div>
                <div>
                  <label htmlFor="pump-dry" className="block font-semibold text-[#133427] mb-1">
                    Dry-Run (m)
                  </label>
                  <input
                    id="pump-dry"
                    type="number"
                    min="1"
                    max="60"
                    value={form.dryRunCutoffMins}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, dryRunCutoffMins: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-[#133427]/20 bg-white px-2.5 py-2 font-mono text-xs text-[#133427]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pump-token" className="block font-semibold text-[#133427] mb-1">
                  Optional Bearer / Webhook Token
                </label>
                <input
                  id="pump-token"
                  type="password"
                  value={form.authToken}
                  onChange={(e) => setForm((p) => ({ ...p, authToken: e.target.value }))}
                  placeholder="Optional secret token for public tunnel URLs"
                  className="w-full rounded-lg border border-[#133427]/20 bg-[#FAF9F4]/60 px-3 py-2 text-xs text-[#133427]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#133427] py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#0C241C] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Pairing Pump...' : 'Pair Wi-Fi Motor Pump'}
              </button>
            </form>
          </div>

          {/* Pump Run History Logs */}
          <div className="rounded-2xl border border-[#133427]/15 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#133427]">
                Motor Pump Run &amp; Signal Log
              </h2>
              <span className="text-xs text-[#8B674A] font-mono tabular-nums">
                {pumpLogs.length} event(s)
              </span>
            </div>

            {pumpLogs.length === 0 ? (
              <p className="text-xs text-[#1E2822]/70">
                No pump start/stop commands sent yet. Pair a Wi-Fi controller above and tap Start Motor to record irrigation runs.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#133427]/12 text-[#8B674A]">
                      <th className="py-2 pr-3 font-semibold">Time</th>
                      <th className="py-2 pr-3 font-semibold">Pump</th>
                      <th className="py-2 pr-3 font-semibold">Action</th>
                      <th className="py-2 pr-3 font-semibold text-right">Duration</th>
                      <th className="py-2 pr-3 font-semibold text-right">Est. Water</th>
                      <th className="py-2 font-semibold">Dispatch Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#133427]/10">
                    {pumpLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-[#1E2822]/75 tabular-nums whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-[#133427]">
                          {log.pumpName}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold uppercase text-[#133427]">
                          {log.action}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          {log.durationMinutes} min
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          {log.estimatedWaterLitres > 0
                            ? `${log.estimatedWaterLitres.toLocaleString('en-IN')} L`
                            : '—'}
                        </td>
                        <td className="py-2.5 text-[#1E2822]/80">{log.dispatchStatus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Hardware Wiring & Wi-Fi Connection Tutorial */
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 rounded-2xl border border-[#133427]/15 bg-white overflow-hidden">
              <img
                src={GENERATED_IMAGES.tutorialWifiPump}
                alt="Smart Wi-Fi irrigation motor pump starter panel beside agricultural field"
                referrerPolicy="no-referrer"
                className="w-full h-64 lg:h-full object-cover"
              />
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-[#133427]/15 bg-white p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#8B674A]">
                <ShieldCheck className="w-4 h-4 text-[#3E8E63]" />
                <span>Step-by-Step Farmer Hardware Tutorial</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-[#133427]">
                How to Connect Your Motor Pump via Wi-Fi &amp; Start It Here
              </h2>

              <ol className="space-y-3 text-xs sm:text-sm text-[#1E2822]/85 list-decimal list-inside">
                <li>
                  <strong>Use a 30A Contactor &amp; MCB (Electrical Safety):</strong> Never connect a 3HP/5HP motor wire directly to an ESP32/NodeMCU. Connect the 5V opto-isolated Wi-Fi relay module in parallel/series with your existing starter Green/Red contactor coil, protected by an MCB.
                </li>
                <li>
                  <strong>Connect to 2.4 GHz Farm Wi-Fi:</strong> Join your farm router (JioFiber, Airtel, BharatFiber, or mobile hotspot) on the <strong>2.4 GHz</strong> band. Flash the Arduino sketch below onto an ESP32/NodeMCU or configure your Shelly smart switch.
                </li>
                <li>
                  <strong>Find the Pump IP or Add Cloud Tunnel:</strong> Note the local IP printed in Serial Monitor (e.g. <code className="font-mono">http://192.168.1.55</code>). When your phone/laptop is on the same Wi-Fi, KISAN SETU triggers it directly; for control from anywhere in India, expose the ESP32 port 80 through a free HTTPS Cloudflare Tunnel or ngrok URL.
                </li>
                <li>
                  <strong>Pair &amp; Set Auto-Shutoff Safety:</strong> Switch back to the <em>Pump Controls</em> tab, enter your pump name, Wi-Fi SSID, endpoint URL, HP rating, and safe auto-shutoff timer, then tap <strong>Start Motor</strong>.
                </li>
              </ol>

              <div className="rounded-xl border border-[#C9784A]/35 bg-[#C9784A]/10 p-3.5 text-xs text-[#8B4722] flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Always keep your dry-run protection relay or water-flow sensor active on borewells, and test your setup with a short 2-minute timer before unattended runs.
                </span>
              </div>
            </div>
          </div>

          {/* Ready-to-Flash ESP32 Sketch */}
          <div className="rounded-2xl border border-[#133427]/15 bg-[#0C241C] text-[#FAF9F4] p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#E5C77B]">
                  Ready-to-Flash Firmware (Arduino IDE)
                </p>
                <h3 className="font-display text-lg font-bold text-white">
                  ESP32 / NodeMCU Wi-Fi Relay HTTP Sketch (with Browser CORS)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => void copySketch()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5C77B] px-3.5 py-2 text-xs font-semibold text-[#0C241C] hover:bg-white transition-colors cursor-pointer"
              >
                {copiedSketch ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSketch ? 'Copied Sketch' : 'Copy Sketch'}</span>
              </button>
            </div>

            <pre className="overflow-x-auto rounded-xl bg-black/45 border border-white/10 p-4 font-mono text-[11px] leading-relaxed text-[#DCE8D5]">
              <code>{ESP32_SKETCH_CODE}</code>
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#DCE8D5]">
              <span className="inline-flex items-center gap-1.5">
                <Droplets className="w-4 h-4 text-[#E5C77B]" />
                <span>Supports direct LAN HTTP + HTTPS tunnel endpoints.</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('control')}
                className="font-semibold text-[#E5C77B] hover:underline cursor-pointer"
              >
                Back to Pump Controls →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
