import type { CafeLayoutPayload, FloorTable, FloorZone } from '@lumarcoffe/shared';
import type { FastifyInstance } from 'fastify';
import crypto from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/connection.js';
import { requireValidSession } from '../middleware/sessionGuard.js';
import { broadcastLanEvent } from '../realtime/socketHub.js';

const saveLayoutSchema = z.object({
  zones: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      width: z.number().int().min(320).max(2400),
      height: z.number().int().min(260).max(1800),
      surface: z
        .enum(['CREAM_TILE', 'WARM_WOOD', 'CONCRETE', 'TERRACE_GREEN'])
        .default('CREAM_TILE'),
      sortOrder: z.number().int(),
    })
  ),
  tables: z.array(
    z.object({
      id: z.string().min(1),
      zoneId: z.string().min(1),
      label: z.string().min(1),
      shape: z.enum(['ROUND', 'SQUARE', 'RECTANGLE', 'COUNTER', 'WALL', 'DOOR', 'PILLAR']),
      x: z.number().int(),
      y: z.number().int(),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      rotation: z.number().int(),
      seats: z.number().int().min(0),
      status: z.enum(['FREE', 'OCCUPIED', 'PENDING_ORDER', 'WAITING_BILL']).default('FREE'),
      qrToken: z.string().optional(),
    })
  ),
});

export async function layoutRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/layout', async (): Promise<CafeLayoutPayload> => {
    const zones = db
      .prepare(
        `SELECT id, name, width, height, surface, sort_order as sortOrder
         FROM floor_zones ORDER BY sort_order ASC`
      )
      .all<FloorZone>();

    const tables = db
      .prepare(
        `SELECT id, zone_id as zoneId, label, shape, x, y, width, height, rotation, seats, status, qr_token as qrToken
         FROM floor_tables`
      )
      .all<FloorTable>();

    return { zones, tables };
  });

  app.put(
    '/api/layout',
    { preHandler: [requireValidSession] },
    async (request, reply) => {
      const parsed = saveLayoutSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'INVALID_LAYOUT', details: parsed.error.flatten() });
      }

      const saveTx = db.transaction((payload: z.infer<typeof saveLayoutSchema>) => {
        db.prepare(`DELETE FROM floor_tables`).run();
        db.prepare(`DELETE FROM floor_zones`).run();

        const insertZone = db.prepare(
          `INSERT INTO floor_zones (id, name, width, height, surface, sort_order) VALUES (?, ?, ?, ?, ?, ?)`
        );
        for (const zItem of payload.zones) {
          insertZone.run(
            zItem.id,
            zItem.name,
            zItem.width,
            zItem.height,
            zItem.surface ?? 'CREAM_TILE',
            zItem.sortOrder
          );
        }

        const insertTable = db.prepare(
          `INSERT INTO floor_tables (id, zone_id, label, shape, x, y, width, height, rotation, seats, status, qr_token)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        for (const tItem of payload.tables) {
          insertTable.run(
            tItem.id,
            tItem.zoneId,
            tItem.label,
            tItem.shape,
            tItem.x,
            tItem.y,
            tItem.width,
            tItem.height,
            tItem.rotation,
            tItem.seats,
            tItem.status,
            tItem.qrToken ?? crypto.randomUUID()
          );
        }
      });

      saveTx(parsed.data);
      broadcastLanEvent('layout:updated', { updatedAt: new Date().toISOString() });

      return { ok: true };
    }
  );
}
