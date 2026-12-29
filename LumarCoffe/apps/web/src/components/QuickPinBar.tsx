import type { ActiveSession, QuickPinEntry } from '@lumarcoffe/shared';
import { useCallback, useEffect, useState } from 'react';
import { lanFetch, saveActiveSession } from '../services/apiClient';
import { subscribeRealtimeEvents } from '../services/realtimeBus';

const ROLE_SHORT: Record<QuickPinEntry['role'], string> = {
  ADMIN: 'Gerente',
  BARISTA: 'Balcão',
  WAITER: 'Mesas',
};

export function QuickPinBar({
  activeSession,
  onLoggedIn,
  onSelectPinValue,
}: {
  activeSession?: ActiveSession | null;
  onLoggedIn: (session: ActiveSession) => void;
  onSelectPinValue?: (pin: string) => void;
}) {
  const [pins, setPins] = useState<QuickPinEntry[]>([
    { id: 'default-1', name: 'Gerente Principal', role: 'ADMIN', pin: '1234' },
    { id: 'default-2', name: 'Sofia (Barista)', role: 'BARISTA', pin: '2222' },
    { id: 'default-3', name: 'Tiago (Esplanada)', role: 'WAITER', pin: '3333' },
  ]);
  const [loadingPin, setLoadingPin] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadPins = useCallback(async () => {
    try {
      const res = await lanFetch<{ pins: QuickPinEntry[] }>('/api/auth/quick-pins');
      if (res.pins?.length) setPins(res.pins);
    } catch {
      // Mantém os PINs padrão em modo offline
    }
  }, []);

  useEffect(() => {
    void loadPins();
    return subscribeRealtimeEvents((ev) => {
      if (ev === 'staff:updated') void loadPins();
    });
  }, [loadPins]);

  const quickOpen = async (entry: QuickPinEntry) => {
    setErr(null);
    setLoadingPin(entry.id);
    onSelectPinValue?.(entry.pin);
    try {
      const nextSession = await lanFetch<ActiveSession>('/api/auth/staff-session', {
        method: 'POST',
        body: JSON.stringify({ pin: entry.pin }),
      });
      saveActiveSession(nextSession);
      onLoggedIn(nextSession);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Ligue-se à rede LAN do café para autenticar.');
    } finally {
      setLoadingPin(null);
    }
  };

  return (
    <div className="quick-pins-bar">
      <div className="quick-pins-label">
        🔑 <b>PINs de Acesso Rápido</b> <span>(toque num perfil para abrir logo):</span>
      </div>
      <div className="quick-pins-list">
        {pins.map((p) => {
          const isCurrent =
            activeSession?.actorType === 'STAFF' && activeSession.staffName === p.name;
          return (
            <button
              key={p.id}
              type="button"
              disabled={loadingPin === p.id}
              className={`quick-pin-pill role-pill-${p.role.toLowerCase()} ${
                isCurrent ? 'current' : ''
              }`}
              onClick={() => void quickOpen(p)}
            >
              <span className="qp-role">{ROLE_SHORT[p.role]}</span>
              <strong className="qp-name">{p.name}</strong>
              <code className="qp-code">PIN: {p.pin}</code>
              <span className="qp-open">{isCurrent ? '✓ Ativo' : 'Abrir →'}</span>
            </button>
          );
        })}
      </div>
      {err && <div className="quick-pin-err">{err}</div>}
    </div>
  );
}
