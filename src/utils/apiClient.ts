const TOKEN_KEY = 'kisansetu_auth_token';
const LEGACY_KEYS = ['agosmart_auth_token', 'agronova_auth_token', 'agrinexa_auth_token'];

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY) || localStorage.getItem('agosmart_auth_token');
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
    for (const legacy of LEGACY_KEYS) {
      localStorage.removeItem(legacy);
    }
  } catch {
    // ignore storage errors
  }
}

export class ApiError extends Error {
  status: number;
  data?: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export interface ApiFetchOptions extends RequestInit {
  timeoutMs?: number;
}

export async function apiFetch<T = any>(
  url: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const { timeoutMs, signal: callerSignal, ...fetchOptions } = options;
  const token = getAuthToken();
  const headers: Record<string, string> = {
    ...(fetchOptions.headers as Record<string, string> | undefined),
  };

  if (
    fetchOptions.body !== undefined &&
    typeof FormData !== 'undefined' &&
    !(fetchOptions.body instanceof FormData) &&
    !headers['Content-Type'] &&
    !headers['content-type']
  ) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const effectiveTimeout = timeoutMs ?? (url.startsWith('/api/ai/') ? 60000 : 25000);
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(new Error('Request timed out.')), effectiveTimeout);

  const onCallerAbort = () => controller.abort(callerSignal?.reason);
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort(callerSignal.reason);
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  try {
    const res = await fetch(url, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    });

    const rawText = await res.text();
    let data: any = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {};
      }
    }

    if (!res.ok) {
      const msg =
        data?.error ||
        (res.status === 413
          ? 'Uploaded file is too large. Please choose a smaller image.'
          : `Request failed (${res.status})`);
      throw new ApiError(msg, res.status, data);
    }
    return data as T;
  } finally {
    window.clearTimeout(timeoutId);
    callerSignal?.removeEventListener('abort', onCallerAbort);
  }
}
