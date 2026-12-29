import {
  calculatePlanQuotas,
  canAddStaffMember,
  canAddStockItem,
  type PlanAddonsConfig,
  type PlanQuotaSummary,
} from '@lumarcoffe/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { db } from '../db/connection.js';

export function getCurrentPlanAddons(): PlanAddonsConfig {
  const row = db
    .prepare(`SELECT extra_stock_packs, extra_staff_seats FROM subscription_plan WHERE id = 1`)
    .get() as { extra_stock_packs: number; extra_staff_seats: number };

  return {
    extraStockPacks: row.extra_stock_packs >= 1 ? 1 : 0,
    extraStaffSeats: row.extra_staff_seats,
  };
}

export function getQuotaSummary(): PlanQuotaSummary {
  const addons = getCurrentPlanAddons();
  const stockCount = (
    db.prepare(`SELECT COUNT(*) as total FROM stock_items`).get() as { total: number }
  ).total;
  const staffCount = (
    db.prepare(`SELECT COUNT(*) as total FROM staff_members WHERE is_active = 1`).get() as {
      total: number;
    }
  ).total;

  return calculatePlanQuotas(addons, {
    currentStockItems: stockCount,
    currentStaffMembers: staffCount,
  });
}

export async function enforceStockQuota(
  _request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const addons = getCurrentPlanAddons();
  const stockCount = (
    db.prepare(`SELECT COUNT(*) as total FROM stock_items`).get() as { total: number }
  ).total;

  const check = canAddStockItem(addons, stockCount);
  if (!check.allowed) {
    reply.code(402).send({
      error: 'QUOTA_EXCEEDED_STOCK',
      limit: check.limit,
      current: stockCount,
      message: check.upgradeHint,
    });
  }
}

export async function enforceStaffQuota(
  _request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const addons = getCurrentPlanAddons();
  const staffCount = (
    db.prepare(`SELECT COUNT(*) as total FROM staff_members WHERE is_active = 1`).get() as {
      total: number;
    }
  ).total;

  const check = canAddStaffMember(addons, staffCount);
  if (!check.allowed) {
    reply.code(402).send({
      error: 'QUOTA_EXCEEDED_STAFF',
      limit: check.limit,
      current: staffCount,
      message: check.upgradeHint,
    });
  }
}
