import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PLAN_PRICING_RULES,
  calculatePlanQuotas,
  canAddStaffMember,
  canAddStockItem,
} from '../dist/index.js';

test('Plano Grátis permite até 100 artigos e 5 funcionários a 0 EUR/mês', () => {
  const summary = calculatePlanQuotas(
    { extraStockPacks: 0, extraStaffSeats: 0 },
    { currentStockItems: 85, currentStaffMembers: 4 }
  );

  assert.equal(summary.maxStockItems, 100);
  assert.equal(summary.maxStaffMembers, 5);
  assert.equal(summary.monthlyPriceEur, 0);
  assert.equal(summary.remainingStockSlots, 15);
  assert.equal(summary.remainingStaffSlots, 1);
  assert.equal(canAddStockItem({ extraStockPacks: 0, extraStaffSeats: 0 }, 99).allowed, true);
  assert.equal(canAddStockItem({ extraStockPacks: 0, extraStaffSeats: 0 }, 100).allowed, false);
  assert.equal(canAddStaffMember({ extraStockPacks: 0, extraStaffSeats: 0 }, 5).allowed, false);
});

test('Add-on +100 artigos até 200 custa 5 EUR/mês e cada funcionário extra custa 2 EUR/mês', () => {
  const addons = { extraStockPacks: 1, extraStaffSeats: 3 };
  const summary = calculatePlanQuotas(addons, {
    currentStockItems: 150,
    currentStaffMembers: 7,
  });

  assert.equal(PLAN_PRICING_RULES.STOCK_PACK_MONTHLY_EUR, 5);
  assert.equal(PLAN_PRICING_RULES.EXTRA_STAFF_MONTHLY_EUR, 2);
  assert.equal(summary.maxStockItems, 200);
  assert.equal(summary.maxStaffMembers, 8);
  assert.equal(summary.breakdown.stockAddonEur, 5);
  assert.equal(summary.breakdown.staffAddonEur, 6);
  assert.equal(summary.monthlyPriceEur, 11);
  assert.equal(canAddStockItem(addons, 199).allowed, true);
  assert.equal(canAddStockItem(addons, 200).allowed, false);
  assert.equal(canAddStaffMember(addons, 7).allowed, true);
  assert.equal(canAddStaffMember(addons, 8).allowed, false);
});
