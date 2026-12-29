/**
 * Regras oficiais de licenciamento e limites Freemium do CaféLAN:
 * - Versão Grátis:
 *   - Editor de disposição do café: incluído
 *   - Página do café para controlo de pedidos de clientes: incluída
 *   - Stock na BD Free: até 100 artigos
 *   - Funcionários: até 5 funcionários
 * - Add-ons pagos:
 *   - +100 artigos (até ao máximo de 200 artigos): +5 EUR / mês
 *   - Cada funcionário extra além dos 5 gratuitos: +2 EUR / mês
 */

export const PLAN_PRICING_RULES = {
  FREE_STOCK_LIMIT: 100,
  MAX_STOCK_WITH_ADDON: 200,
  STOCK_PACK_SIZE: 100,
  STOCK_PACK_MONTHLY_EUR: 5,

  FREE_STAFF_LIMIT: 5,
  EXTRA_STAFF_MONTHLY_EUR: 2,
} as const;

export interface PlanAddonsConfig {
  /** 0 = Plano Free (100 artigos), 1 = Pack +100 ativo (até 200 artigos por 5€/mês) */
  extraStockPacks: 0 | 1;
  /** Número de funcionários adicionais além dos 5 gratuitos (2€/mês cada) */
  extraStaffSeats: number;
}

export interface PlanQuotaSummary {
  maxStockItems: number;
  maxStaffMembers: number;
  currentStockItems: number;
  currentStaffMembers: number;
  remainingStockSlots: number;
  remainingStaffSlots: number;
  monthlyPriceEur: number;
  breakdown: {
    stockAddonEur: number;
    staffAddonEur: number;
  };
}

export function calculatePlanQuotas(
  addons: PlanAddonsConfig,
  usage: { currentStockItems: number; currentStaffMembers: number }
): PlanQuotaSummary {
  const normalizedStockPacks: 0 | 1 = addons.extraStockPacks >= 1 ? 1 : 0;
  const normalizedExtraStaff = Math.max(0, Math.floor(addons.extraStaffSeats));

  const maxStockItems =
    PLAN_PRICING_RULES.FREE_STOCK_LIMIT +
    normalizedStockPacks * PLAN_PRICING_RULES.STOCK_PACK_SIZE;

  const maxStaffMembers =
    PLAN_PRICING_RULES.FREE_STAFF_LIMIT + normalizedExtraStaff;

  const stockAddonEur =
    normalizedStockPacks * PLAN_PRICING_RULES.STOCK_PACK_MONTHLY_EUR;
  const staffAddonEur =
    normalizedExtraStaff * PLAN_PRICING_RULES.EXTRA_STAFF_MONTHLY_EUR;

  return {
    maxStockItems: Math.min(maxStockItems, PLAN_PRICING_RULES.MAX_STOCK_WITH_ADDON),
    maxStaffMembers,
    currentStockItems: usage.currentStockItems,
    currentStaffMembers: usage.currentStaffMembers,
    remainingStockSlots: Math.max(0, maxStockItems - usage.currentStockItems),
    remainingStaffSlots: Math.max(0, maxStaffMembers - usage.currentStaffMembers),
    monthlyPriceEur: stockAddonEur + staffAddonEur,
    breakdown: {
      stockAddonEur,
      staffAddonEur,
    },
  };
}

export function canAddStockItem(
  addons: PlanAddonsConfig,
  currentStockCount: number
): { allowed: boolean; limit: number; upgradeHint?: string } {
  const limit =
    addons.extraStockPacks >= 1
      ? PLAN_PRICING_RULES.MAX_STOCK_WITH_ADDON
      : PLAN_PRICING_RULES.FREE_STOCK_LIMIT;

  if (currentStockCount < limit) {
    return { allowed: true, limit };
  }

  if (addons.extraStockPacks === 0) {
    return {
      allowed: false,
      limit,
      upgradeHint: `Limite gratuito de ${PLAN_PRICING_RULES.FREE_STOCK_LIMIT} artigos atingido. Ative +100 artigos (até ${PLAN_PRICING_RULES.MAX_STOCK_WITH_ADDON}) por +${PLAN_PRICING_RULES.STOCK_PACK_MONTHLY_EUR}€/mês.`,
    };
  }

  return {
    allowed: false,
    limit,
    upgradeHint: `Limite máximo de ${PLAN_PRICING_RULES.MAX_STOCK_WITH_ADDON} artigos atingido.`,
  };
}

export function canAddStaffMember(
  addons: PlanAddonsConfig,
  currentStaffCount: number
): { allowed: boolean; limit: number; upgradeHint?: string } {
  const limit =
    PLAN_PRICING_RULES.FREE_STAFF_LIMIT +
    Math.max(0, Math.floor(addons.extraStaffSeats));

  if (currentStaffCount < limit) {
    return { allowed: true, limit };
  }

  return {
    allowed: false,
    limit,
    upgradeHint: `Limite atual de ${limit} funcionários atingido (${PLAN_PRICING_RULES.FREE_STAFF_LIMIT} grátis incluídos). Adicione +1 funcionário por +${PLAN_PRICING_RULES.EXTRA_STAFF_MONTHLY_EUR}€/mês.`,
  };
}
