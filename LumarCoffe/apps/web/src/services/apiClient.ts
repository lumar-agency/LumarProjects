import type { ActiveSession } from '@lumarcoffe/shared';
import { handleSimulatedLanRequest } from './lanSimulator';

const SESSION_STORAGE_KEY = 'lumarcoffe_active_session';

/**
 * Deteta se estamos a correr na GitHub Page estática (ou modo demo explícito)
 * para usar o Simulador Interativo LAN sem depender de servidor Node externo.
 */
let detectedSimulatorMode: boolean | null =
  import.meta.env.VITE_GITHUB_PAGES === 'true' ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io'))
    ? true
    : null;

export function isRunningInSimulatorMode(): boolean {
  return Boolean(detectedSimulatorMode);
}

export function forceSimulatorMode(enabled: boolean): void {
  detectedSimulatorMode = enabled;
  window.dispatchEvent(new CustomEvent('lumarcoffe:mode-changed'));
}

export function getSavedSession(): ActiveSession | null {
  const raw = localStorage.getItem(SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ActiveSession;
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: ActiveSession | null): void {
  if (!session) {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } else {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }
  window.dispatchEvent(new CustomEvent('lumarcoffe:session-changed'));
}

export async function lanFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const session = getSavedSession();

  if (detectedSimulatorMode === true) {
    return handleSimulatedLanRequest<T>(path, options, session);
  }

  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (session?.sessionToken) {
    headers.set('Authorization', `Bearer ${session.sessionToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({ message: response.statusText }));
    throw new Error(errBody.message || `Erro HTTP ${response.status}`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    // Se devolveu HTML estático em vez de JSON (ex: preview estático), ativa o simulador
    detectedSimulatorMode = true;
    return handleSimulatedLanRequest<T>(path, options, session);
  }

  detectedSimulatorMode = false;
  return (await response.json()) as T;
}
