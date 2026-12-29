import type { StockItem } from '@lumarcoffe/shared';
import type { FastifyInstance } from 'fastify';
import crypto from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/connection.js';
import { enforceStockQuota, getQuotaSummary } from '../middleware/quotaGuard.js';
import { requireValidSession } from '../middleware/sessionGuard.js';
import { broadcastLanEvent } from '../realtime/socketHub.js';

const createStockSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  priceCents: z.number().int().nonnegative(),
  stockQty: z.number().nonnegative(),
  minStockQty: z.number().nonnegative().default(5),
  unit: z.enum(['un', 'kg', 'l', 'dose']).default('un'),
  isVisibleOnPage: z.boolean().default(true),
});

const patchStockSchema = z.object({
  priceCents: z.number().int().nonnegative().optional(),
  stockQty: z.number().nonnegative().optional(),
  minStockQty: z.number().nonnegative().optional(),
  isVisibleOnPage: z.boolean().optional(),
});

export async function stockRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/stock', async () => {
    const rows = db
      .prepare(
        `SELECT id, sku, name, category, price_cents as priceCents,
                stock_qty as stockQty, min_stock_qty as minStockQty,
                unit, is_visible_on_page as isVisibleOnPage, created_at as createdAt
         FROM stock_items ORDER BY category ASC, name ASC`
      )
      .all() as Array<Omit<StockItem, 'isVisibleOnPage'> & { isVisibleOnPage: number }>;

    const items: StockItem[] = rows.map((r) => ({
      ...r,
      isVisibleOnPage: Boolean(r.isVisibleOnPage),
    }));

    return {
      items,
      quota: getQuotaSummary(),
    };
  });

  app.post(
    '/api/stock',
    { preHandler: [requireValidSession, enforceStockQuota] },
    async (request, reply) => {
      const parsed = createStockSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'INVALID_STOCK_ITEM', details: parsed.error.flatten() });
      }

      const id = `stk-${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date().toISOString();

      try {
        db.prepare(
          `INSERT INTO stock_items (id, sku, name, category, price_cents, stock_qty, min_stock_qty, unit, is_visible_on_page, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          id,
          parsed.data.sku,
          parsed.data.name,
          parsed.data.category,
          parsed.data.priceCents,
          parsed.data.stockQty,
          parsed.data.minStockQty,
          parsed.data.unit,
          parsed.data.isVisibleOnPage ? 1 : 0,
          now
        );
      } catch (err) {
        return reply.code(409).send({
          error: 'DUPLICATE_SKU',
          message: 'Já existe um artigo registado com este SKU.',
          detail: String(err),
        });
      }

      broadcastLanEvent('stock:updated', { itemId: id });
      return reply.code(201).send({ id, quota: getQuotaSummary() });
    }
  );

  app.patch(
    '/api/stock/:id',
    { preHandler: [requireValidSession] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const parsed = patchStockSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'INVALID_PATCH' });
      }

      const existing = db.prepare(`SELECT id FROM stock_items WHERE id = ?`).get(id);
      if (!existing) {
        return reply.code(404).send({ error: 'NOT_FOUND' });
      }

      if (parsed.data.stockQty !== undefined) {
        db.prepare(`UPDATE stock_items SET stock_qty = ? WHERE id = ?`).run(parsed.data.stockQty, id);
      }
      if (parsed.data.minStockQty !== undefined) {
        db.prepare(`UPDATE stock_items SET min_stock_qty = ? WHERE id = ?`).run(parsed.data.minStockQty, id);
      }
      if (parsed.data.priceCents !== undefined) {
        db.prepare(`UPDATE stock_items SET price_cents = ? WHERE id = ?`).run(parsed.data.priceCents, id);
      }
      if (parsed.data.isVisibleOnPage !== undefined) {
        db.prepare(`UPDATE stock_items SET is_visible_on_page = ? WHERE id = ?`).run(
          parsed.data.isVisibleOnPage ? 1 : 0,
          id
        );
      }

      broadcastLanEvent('stock:updated', { itemId: id });
      return { ok: true, quota: getQuotaSummary() };
    }
  );

  app.delete(
    '/api/stock/:id',
    { preHandler: [requireValidSession] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const res = db.prepare(`DELETE FROM stock_items WHERE id = ?`).run(id);
      if (res.changes === 0) {
        return reply.code(404).send({ error: 'NOT_FOUND', message: 'Artigo não encontrado.' });
      }
      broadcastLanEvent('stock:updated', { itemId: id, deleted: true });
      return { ok: true, quota: getQuotaSummary() };
    }
  );
}
