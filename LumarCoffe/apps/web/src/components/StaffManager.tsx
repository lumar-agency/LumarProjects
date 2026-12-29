import type {
  ActiveSession,
  PlanQuotaSummary,
  StaffMember,
  StaffRole,
} from '@lumarcoffe/shared';
import React, { useCallback, useEffect, useState } from 'react';
import { lanFetch, saveActiveSession } from '../services/apiClient';
import { subscribeRealtimeEvents } from '../services/realtimeBus';

const ROLE_LABELS: Record<StaffRole, string> = {
  ADMIN: 'Gerente (Admin)',
  BARISTA: 'Balcão / Barista',
  WAITER: 'Mesa / Esplanada',
};

export function StaffManager({
  onQuotaChange,
  onSwitchSession,
}: {
  onQuotaChange?: () => void;
  onSwitchSession?: (session: ActiveSession) => void;
}) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [quota, setQuota] = useState<PlanQuotaSummary | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('WAITER');
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadStaff = useCallback(async () => {
    try {
      const res = await lanFetch<{ staff: StaffMember[]; quota: PlanQuotaSummary }>('/api/staff');
      setStaff(res.staff);
      setQuota(res.quota);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Toque num dos PINs rápidos acima para ver a equipa.');
    }
  }, []);

  useEffect(() => {
    void loadStaff();
    return subscribeRealtimeEvents((ev) => {
      if (ev === 'staff:updated') void loadStaff();
    });
  }, [loadStaff]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await lanFetch('/api/staff', {
        method: 'POST',
        body: JSON.stringify({ name, role, pin }),
      });
      setName('');
      setPin('');
      await loadStaff();
      onQuotaChange?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao adicionar funcionário');
    }
  };

  const handleRemove = async (id: string) => {
    setErrorMsg(null);
    try {
      await lanFetch(`/api/staff/${id}`, { method: 'DELETE' });
      await loadStaff();
      onQuotaChange?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao remover funcionário');
    }
  };

  const loginDirectlyAs = async (memberPin?: string) => {
    if (!memberPin) return;
    try {
      const nextSession = await lanFetch<ActiveSession>('/api/auth/staff-session', {
        method: 'POST',
        body: JSON.stringify({ pin: memberPin }),
      });
      saveActiveSession(nextSession);
      onSwitchSession?.(nextSession);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao abrir sessão');
    }
  };

  const pct = quota
    ? Math.min(100, Math.round((quota.currentStaffMembers / quota.maxStaffMembers) * 100))
    : 0;

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>👥 Equipa, PINs & Funcionários do Café</h2>
          <p className="muted">
            Até 5 funcionários incluídos na versão grátis (+2,00 €/mês por cada funcionário extra).
          </p>
        </div>
        {quota && (
          <div className="quota-meter-wrap">
            <div className="quota-meter-head">
              <strong>
                {quota.currentStaffMembers} / {quota.maxStaffMembers} funcionários
              </strong>
              <span>{quota.remainingStaffSlots} vagas</span>
            </div>
            <div className="progress-track">
              <div
                className={`progress-fill ${pct >= 100 ? 'danger' : pct >= 80 ? 'warn' : ''}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {errorMsg && <div className="alert-error">{errorMsg}</div>}

      <form className="inline-form surface-bar" onSubmit={handleCreate}>
        <input
          required
          placeholder="Nome completo"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <select value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
          <option value="WAITER">Mesa / Esplanada</option>
          <option value="BARISTA">Balcão / Barista</option>
          <option value="ADMIN">Gerente (Admin)</option>
        </select>
        <input
          required
          minLength={4}
          maxLength={12}
          placeholder="PIN de acesso (ex: 4444)"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
        />
        <button type="submit" className="btn-primary">
          + Registar Funcionário
        </button>
      </form>

      <div className="staff-grid">
        {staff.map((s) => (
          <div key={s.id} className="staff-card">
            <div>
              <strong>{s.name}</strong>
              <div style={{ margin: '0.25rem 0' }}>
                <span className={`role-badge role-${s.role.toLowerCase()}`}>
                  {ROLE_LABELS[s.role]}
                </span>
                {s.accessPin && <code className="pin-chip">PIN: {s.accessPin}</code>}
              </div>
              <small className="muted">
                Ativo desde {new Date(s.createdAt).toLocaleDateString('pt-PT')}
              </small>
            </div>
            <div className="staff-actions-col">
              {s.accessPin && (
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => void loginDirectlyAs(s.accessPin)}
                >
                  Abrir Sessão →
                </button>
              )}
              <button
                type="button"
                className="btn-link-danger"
                onClick={() => void handleRemove(s.id)}
              >
                Desativar
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
