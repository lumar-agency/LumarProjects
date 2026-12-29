import type { PlanAddonsConfig, PlanQuotaSummary } from '@lumarcoffe/shared';
import { useCallback, useEffect, useState } from 'react';
import { lanFetch } from '../services/apiClient';

export function PlanUsageCard({ refreshKey }: { refreshKey?: number }) {
  const [addons, setAddons] = useState<PlanAddonsConfig>({
    extraStockPacks: 0,
    extraStaffSeats: 0,
  });
  const [quota, setQuota] = useState<PlanQuotaSummary | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadPlan = useCallback(async () => {
    const res = await lanFetch<{ addons: PlanAddonsConfig; quota: PlanQuotaSummary }>('/api/plan');
    setAddons(res.addons);
    setQuota(res.quota);
  }, []);

  useEffect(() => {
    void loadPlan();
  }, [loadPlan, refreshKey]);

  const updatePlan = async (next: PlanAddonsConfig) => {
    setMsg(null);
    try {
      const res = await lanFetch<{ addons: PlanAddonsConfig; quota: PlanQuotaSummary }>(
        '/api/plan',
        {
          method: 'PATCH',
          body: JSON.stringify(next),
        }
      );
      setAddons(res.addons);
      setQuota(res.quota);
      setMsg('Plano LumarCoffe e limites da BD atualizados com sucesso!');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Inicie sessão de gerente para alterar add-ons.');
    }
  };

  if (!quota) return null;

  return (
    <section className="card plan-card">
      <div className="card-header">
        <div>
          <h2>💶 Plano LumarCoffe & Escalabilidade Transparente</h2>
          <p className="muted">
            Comece 100% grátis na rede do café. Pague apenas se precisar de ultrapassar 100 artigos ou 5 funcionários.
          </p>
        </div>
        <div className="price-tag-large">
          <span>Mensalidade Atual</span>
          <strong>{quota.monthlyPriceEur.toFixed(2)} € / mês</strong>
        </div>
      </div>

      {msg && <div className="alert-info">{msg}</div>}

      <div className="plan-controls">
        <div className="plan-box">
          <div className="plan-box-top">
            <strong>📦 Base de Dados de Stock</strong>
            <span className="quota-pill">
              {quota.currentStockItems} / {quota.maxStockItems} artigos
            </span>
          </div>
          <p className="muted">
            Inclui até <b>100 artigos grátis</b>. O add-on desbloqueia +100 artigos (até 200 artigos).
          </p>
          <label className="checkbox-row highlight-toggle">
            <input
              type="checkbox"
              checked={addons.extraStockPacks === 1}
              onChange={(e) =>
                void updatePlan({
                  ...addons,
                  extraStockPacks: e.target.checked ? 1 : 0,
                })
              }
            />
            <span>Ativar +100 Artigos (até 200 na BD) — <b>+5,00 € / mês</b></span>
          </label>
        </div>

        <div className="plan-box">
          <div className="plan-box-top">
            <strong>👥 Contas de Funcionários</strong>
            <span className="quota-pill">
              {quota.currentStaffMembers} / {quota.maxStaffMembers} ativos
            </span>
          </div>
          <p className="muted">
            Inclui até <b>5 funcionários grátis</b>. Cada funcionário adicional custa <b>+2,00 €/mês</b>.
          </p>
          <div className="inline-form" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
            <button
              type="button"
              className="btn-secondary"
              disabled={addons.extraStaffSeats <= 0}
              onClick={() =>
                void updatePlan({
                  ...addons,
                  extraStaffSeats: Math.max(0, addons.extraStaffSeats - 1),
                })
              }
            >
              − Remover Vaga
            </button>
            <span className="extra-staff-counter">
              <b>+{addons.extraStaffSeats}</b> extra ({quota.breakdown.staffAddonEur.toFixed(2)} €/mês)
            </span>
            <button
              type="button"
              className="btn-primary"
              onClick={() =>
                void updatePlan({
                  ...addons,
                  extraStaffSeats: addons.extraStaffSeats + 1,
                })
              }
            >
              +1 Funcionário (+2€)
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
