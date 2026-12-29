import { PLAN_PRICING_RULES } from '@lumarcoffe/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/connection.js';
import { getCurrentPlanAddons, getQuotaSummary } from '../middleware/quotaGuard.js';
import { requireValidSession } from '../middleware/sessionGuard.js';

const updatePlanSchema = z.object({
  extraStockPacks: z.union([z.literal(0), z.literal(1)]),
  extraStaffSeats: z.number().int().min(0).max(50),
});

export async function planRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/plan', async () => {
    return {
      pricingRules: PLAN_PRICING_RULES,
      addons: getCurrentPlanAddons(),
      quota: getQuotaSummary(),
    };
  });

  app.patch(
    '/api/plan',
    { preHandler: [requireValidSession] },
    async (request, reply) => {
      const parsed = updatePlanSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'INVALID_PLAN_CONFIG', details: parsed.error.flatten() });
      }

      db.prepare(
        `UPDATE subscription_plan
         SET extra_stock_packs = ?, extra_staff_seats = ?, updated_at = ?
         WHERE id = 1`
      ).run(parsed.data.extraStockPacks, parsed.data.extraStaffSeats, new Date().toISOString());

      return {
        addons: getCurrentPlanAddons(),
        quota: getQuotaSummary(),
      };
    }
  );
}
