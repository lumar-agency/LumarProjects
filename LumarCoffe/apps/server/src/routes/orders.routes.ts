import type {
  OfflineOrderEnvelope,
  OfflineSyncResult,
  OrderLineInput,
  OrderOrigin,
  OrderRecord,
} from '@lumarcoffe/shared';
import type { FastifyInstance } from 'fastify';
import crypto from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/connection.js';
import { requireValidSession } from '../middleware/sessionGuard.js';
import { broadcastLanEvent } from '../realtime/socketHub.js';

const orderItemSchema = z.object({
  stockItemId: z.string().min(1),
  nameSnapshot: z.string().min(1),
  unitPriceCents: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
  notes: z.string().optional(),
});

const orderEnvelopeSchema = z.object({
  clientOrderUuid: z.string().min(8),
  cafeId: z.string().min(1),
  tableId: z.string().min(1),
  tableLabel: z.string().min(1),
  customerName: z.string().optional(),
  items: z.array(orderItemSchema).min(1),
  notes: z.string().optional(),
  recordedOfflineAt: z.string(),
});

const batchSyncSchema = z.object({
  orders: z.array(orderEnvelopeSchema).min(1),
});

function persistOrderIdempotent(
  envelope: OfflineOrderEnvelope,
  origin: OrderOrigin
): { orderId: string; alreadyExisted: boolean; stockWarning: boolean } {
  const existing = db
    .prepare(`SELECT id, stock_warning as stockWarning FROM orders WHERE client_order_uuid = ?`)
    .get(envelope.clientOrderUuid) as { id: string; stockWarning: number } | undefined;

  if (existing) {
    return {
      orderId: existing.id,
      alreadyExisted: true,
      stockWarning: Boolean(existing.stockWarning),
    };
  }

  const orderId = `ord-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    let totalCents = 0;
    let stockWarning = false;

    for (const item of envelope.items) {
      totalCents += item.unitPriceCents * item.quantity;
      const stockRow = db
        .prepare(`SELECT stock_qty FROM stock_items WHERE id = ?`)
        .get(item.stockItemId) as { stock_qty: number } | undefined;

      if (!stockRow || stockRow.stock_qty < item.quantity) {
        stockWarning = true;
      }

      if (stockRow) {
        db.prepare(`UPDATE stock_items SET stock_qty = MAX(0, stock_qty - ?) WHERE id = ?`).run(
          item.quantity,
          item.stockItemId
        );
      }
    }

    db.prepare(
      `INSERT INTO orders (id, client_order_uuid, table_id, table_label, customer_name, origin, status, stock_warning, total_cents, notes, recorded_offline_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'NEW', ?, ?, ?, ?, ?)`
    ).run(
      orderId,
      envelope.clientOrderUuid,
      envelope.tableId,
      envelope.tableLabel,
      envelope.customerName ?? null,
      origin,
      stockWarning ? 1 : 0,
      totalCents,
      envelope.notes ?? null,
      envelope.recordedOfflineAt,
      now
    );

    const insertLine = db.prepare(
      `INSERT INTO order_items (order_id, stock_item_id, name_snapshot, unit_price_cents, quantity, notes)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const item of envelope.items) {
      insertLine.run(
        orderId,
        item.stockItemId,
        item.nameSnapshot,
        item.unitPriceCents,
        item.quantity,
        item.notes ?? null
      );
    }

    db.prepare(`UPDATE floor_tables SET status = 'PENDING_ORDER' WHERE id = ?`).run(
      envelope.tableId
    );

    return stockWarning;
  });

  const stockWarning = tx();
  return { orderId, alreadyExisted: false, stockWarning };
}

export async function ordersRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/orders', async (): Promise<{ orders: OrderRecord[] }> => {
    const orderRows = db
      .prepare(
        `SELECT id, client_order_uuid as clientOrderUuid, table_id as tableId, table_label as tableLabel,
                customer_name as customerName, origin, status, stock_warning as stockWarning,
                total_cents as totalCents, notes, recorded_offline_at as recordedOfflineAt, created_at as createdAt
         FROM orders ORDER BY created_at DESC LIMIT 100`
      )
      .all() as Array<Omit<OrderRecord, 'items' | 'stockWarning'> & { stockWarning: number }>;

    const selectItems = db.prepare(
      `SELECT stock_item_id as stockItemId, name_snapshot as nameSnapshot,
              unit_price_cents as unitPriceCents, quantity, notes
       FROM order_items WHERE order_id = ?`
    );

    const orders: OrderRecord[] = orderRows.map((o) => ({
      ...o,
      stockWarning: Boolean(o.stockWarning),
      items: selectItems.all(o.id) as OrderLineInput[],
    }));

    return { orders };
  });

  app.post(
    '/api/orders',
    { preHandler: [requireValidSession] },
    async (request, reply) => {
      const parsed = orderEnvelopeSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'INVALID_ORDER', details: parsed.error.flatten() });
      }

      const origin: OrderOrigin =
        request.sessionActor?.actorType === 'STAFF' ? 'STAFF_POS' : 'CAFE_PAGE';
      const outcome = persistOrderIdempotent(parsed.data, origin);

      broadcastLanEvent('order:created', {
        orderId: outcome.orderId,
        tableId: parsed.data.tableId,
        tableLabel: parsed.data.tableLabel,
      });
      broadcastLanEvent('layout:updated', { tableId: parsed.data.tableId });
      broadcastLanEvent('stock:updated', { reason: 'order' });

      return reply.code(201).send(outcome);
    }
  );

  app.post(
    '/api/orders/sync',
    { preHandler: [requireValidSession] },
    async (request, reply) => {
      const parsed = batchSyncSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'INVALID_SYNC_BATCH', details: parsed.error.flatten() });
      }

      const results: OfflineSyncResult['results'] = [];
      let newlySynced = 0;

      for (const envelope of parsed.data.orders) {
        const outcome = persistOrderIdempotent(envelope, 'OFFLINE_SYNC');
        if (!outcome.alreadyExisted) newlySynced += 1;

        results.push({
          clientOrderUuid: envelope.clientOrderUuid,
          orderId: outcome.orderId,
          status: outcome.alreadyExisted ? 'ALREADY_SYNCED' : 'SYNCED',
          stockWarning: outcome.stockWarning,
        });
      }

      if (newlySynced > 0) {
        broadcastLanEvent('order:synced', { syncedCount: newlySynced });
        broadcastLanEvent('layout:updated', { reason: 'offline_sync' });
        broadcastLanEvent('stock:updated', { reason: 'offline_sync' });
      }

      const response: OfflineSyncResult = {
        syncedCount: newlySynced,
        results,
      };
      return response;
    }
  );

  app.patch(
    '/api/orders/:id/status',
    { preHandler: [requireValidSession] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const bodySchema = z.object({
        status: z.enum(['NEW', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED']),
      });
      const parsed = bodySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'INVALID_STATUS' });
      }

      db.prepare(`UPDATE orders SET status = ? WHERE id = ?`).run(parsed.data.status, id);
      if (parsed.data.status === 'DELIVERED' || parsed.data.status === 'CANCELLED') {
        const ord = db.prepare(`SELECT table_id FROM orders WHERE id = ?`).get(id) as
          | { table_id: string }
          | undefined;
        if (ord) {
          db.prepare(`UPDATE floor_tables SET status = 'OCCUPIED' WHERE id = ?`).run(ord.table_id);
        }
      }
      broadcastLanEvent('order:status_changed', { orderId: id, status: parsed.data.status });
      broadcastLanEvent('layout:updated', { orderId: id });

      return { ok: true };
    }
  );
}
