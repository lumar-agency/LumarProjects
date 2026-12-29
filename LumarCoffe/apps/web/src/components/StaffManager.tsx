import type { PlanQuotaSummary, StaffMember, StaffRole } from '@lumarcoffe/shared';
import React, { useCallback, useEffect, useState } from 'react';
import { lanFetch } from '../services/apiClient';

const ROLE_LABELS: Record<StaffRole, string> = {
  ADMIN: 'Gerente (Admin)',
  BARISTA: 'Balcão / Barista',
  WAITER: 'Mesa / Esplanada',
};

export function StaffManager({ onQuotaChange }: { onQuotaChange?: () => void }) {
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
      setErrorMsg(err instanceof Error ? err.message : 'Inicie sessão para gerir funcionários.');
    }
  }, []);

  useEffect(() => {
    void loadStaff();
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

  const pct = quota
    ? Math.min(100, Math.round((quota.currentStaffMembers / quota.maxStaffMembers) * 100))
    : 0;

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>👥 Equipa & Funcionários do Café</h2>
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
          type="password"
          minLength={4}
          maxLength={12}
          placeholder="PIN LAN (4+ dígitos)"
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
              <span className={`role-badge role-${s.role.toLowerCase()}`}>
                {ROLE_LABELS[s.role]}
              </span>
              <small className="muted">
                Ativo desde {new Date(s.createdAt).toLocaleDateString('pt-PT')}
              </small>
            </div>
            <button
              type="button"
              className="btn-link-danger"
              onClick={() => void handleRemove(s.id)}
            >
              Desativar
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
