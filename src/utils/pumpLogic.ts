import type { PumpControllerType, PumpDevice } from '../types/agri';

export interface PumpValidationResult {
  valid: boolean;
  error?: string;
  normalizedEndpoint: string;
  normalizedHp: number;
  normalizedAutoShutoffMins: number;
  normalizedDryRunMins: number;
  normalizedRelayPin: number;
}

const PRIVATE_LAN_PATTERNS = [
  /^192\.168\.\d{1,3}\.\d{1,3}$/i,
  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/i,
  /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/i,
  /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/i,
  /^localhost$/i,
  /\.local$/i,
  /\.lan$/i,
];

export function isPrivateLanEndpoint(rawUrl: string): boolean {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) return false;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
    const parsed = new URL(withProto);
    const host = parsed.hostname.toLowerCase();
    return PRIVATE_LAN_PATTERNS.some((rx) => rx.test(host));
  } catch {
    return false;
  }
}

export function validatePumpConfig(input: {
  name: string;
  wifiSsid: string;
  endpointUrl: string;
  horsePower: number;
  autoShutoffMinutes: number;
  dryRunCutoffMins?: number;
  relayPin?: number;
}): PumpValidationResult {
  const name = String(input.name ?? '').trim();
  const ssid = String(input.wifiSsid ?? '').trim();
  const rawEndpoint = String(input.endpointUrl ?? '').trim();

  if (name.length < 2 || name.length > 60) {
    return {
      valid: false,
      error: 'Pump name must be between 2 and 60 characters.',
      normalizedEndpoint: '',
      normalizedHp: 3,
      normalizedAutoShutoffMins: 30,
      normalizedDryRunMins: 5,
      normalizedRelayPin: 5,
    };
  }

  if (ssid.length < 1 || ssid.length > 64) {
    return {
      valid: false,
      error: 'Enter the farm Wi-Fi network name (SSID) that your controller uses.',
      normalizedEndpoint: '',
      normalizedHp: 3,
      normalizedAutoShutoffMins: 30,
      normalizedDryRunMins: 5,
      normalizedRelayPin: 5,
    };
  }

  if (!rawEndpoint) {
    return {
      valid: false,
      error: 'Enter the Wi-Fi controller IP address or HTTP/HTTPS endpoint URL (e.g., http://192.168.1.55).',
      normalizedEndpoint: '',
      normalizedHp: 3,
      normalizedAutoShutoffMins: 30,
      normalizedDryRunMins: 5,
      normalizedRelayPin: 5,
    };
  }

  const lowerRaw = rawEndpoint.toLowerCase();
  if (lowerRaw.startsWith('javascript:') || lowerRaw.startsWith('data:') || lowerRaw.startsWith('file:')) {
    return {
      valid: false,
      error: 'Only http:// or https:// controller endpoints are permitted.',
      normalizedEndpoint: '',
      normalizedHp: 3,
      normalizedAutoShutoffMins: 30,
      normalizedDryRunMins: 5,
      normalizedRelayPin: 5,
    };
  }

  const normalizedEndpoint = /^https?:\/\//i.test(rawEndpoint)
    ? rawEndpoint.replace(/\/+$/, '')
    : `http://${rawEndpoint.replace(/\/+$/, '')}`;

  try {
    const parsed = new URL(normalizedEndpoint);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Bad protocol');
    }
    if (!parsed.hostname || parsed.hostname.length < 3) {
      throw new Error('Bad host');
    }
  } catch {
    return {
      valid: false,
      error: 'Invalid controller IP or URL. Example: http://192.168.1.55 or https://my-farm-pump.trycloudflare.com',
      normalizedEndpoint: '',
      normalizedHp: 3,
      normalizedAutoShutoffMins: 30,
      normalizedDryRunMins: 5,
      normalizedRelayPin: 5,
    };
  }

  const rawHp = Number(input.horsePower);
  const normalizedHp = Number.isFinite(rawHp) ? Math.min(50, Math.max(0.5, rawHp)) : 3;

  const rawShutoff = Number(input.autoShutoffMinutes);
  const normalizedAutoShutoffMins = Number.isFinite(rawShutoff)
    ? Math.min(360, Math.max(1, Math.round(rawShutoff)))
    : 30;

  const rawDry = Number(input.dryRunCutoffMins ?? 5);
  const normalizedDryRunMins = Number.isFinite(rawDry)
    ? Math.min(60, Math.max(1, Math.round(rawDry)))
    : 5;

  const rawPin = Number(input.relayPin ?? 5);
  const normalizedRelayPin = Number.isFinite(rawPin)
    ? Math.min(39, Math.max(0, Math.round(rawPin)))
    : 5;

  return {
    valid: true,
    normalizedEndpoint,
    normalizedHp,
    normalizedAutoShutoffMins,
    normalizedDryRunMins,
    normalizedRelayPin,
  };
}

export function buildPumpCommandUrls(
  device: Pick<PumpDevice, 'endpointUrl' | 'controllerType' | 'relayPin'>,
  action: 'start' | 'stop',
): { primaryUrl: string; statusUrl: string; method: 'GET' | 'POST' } {
  const base = String(device.endpointUrl || '').replace(/\/+$/, '');
  const controllerType: PumpControllerType = device.controllerType || 'esp32-http';
  const pin = Number.isFinite(device.relayPin) ? device.relayPin : 5;

  if (controllerType === 'shelly-tasmota') {
    const turn = action === 'start' ? 'on' : 'off';
    return {
      primaryUrl: `${base}/relay/0?turn=${turn}`,
      statusUrl: `${base}/status`,
      method: 'GET',
    };
  }

  if (controllerType === 'webhook') {
    return {
      primaryUrl: `${base}?action=${action}&pin=${pin}`,
      statusUrl: base,
      method: 'POST',
    };
  }

  // Default: esp32-http
  return {
    primaryUrl: `${base}/pump/${action === 'start' ? 'on' : 'off'}?pin=${pin}`,
    statusUrl: `${base}/status`,
    method: 'GET',
  };
}

export function estimateLitresPerHour(horsePower: number): number {
  const hp = Number.isFinite(horsePower) && horsePower > 0 ? horsePower : 3;
  // Practical centrifugal/borewell agricultural estimate ~4,200 L/hr per HP at moderate head
  return Math.round(hp * 4200);
}

export function estimateWaterPumpedLitres(horsePower: number, elapsedSeconds: number): number {
  const secs = Number.isFinite(elapsedSeconds) && elapsedSeconds > 0 ? elapsedSeconds : 0;
  const lph = estimateLitresPerHour(horsePower);
  return Math.round((lph / 3600) * secs);
}

export function computePumpTargetEndIso(startedAtIso: string, durationMinutes: number): string {
  const startMs = Date.parse(startedAtIso);
  const safeStart = Number.isFinite(startMs) ? startMs : Date.now();
  const mins = Number.isFinite(durationMinutes) && durationMinutes > 0 ? durationMinutes : 30;
  return new Date(safeStart + mins * 60 * 1000).toISOString();
}

export function formatPumpTimer(remainingSeconds: number): string {
  const clamped = Math.max(0, Math.floor(remainingSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}
