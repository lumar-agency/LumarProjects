import type { StaffMember } from '@lumarcoffe/shared';
import type { FastifyInstance } from 'fastify';
import crypto from 'node:crypto';
import { z } from 'zod';
import { db, hashPin } from '../db/connection.js';
import { enforceStaffQuota, getQuotaSummary } from '../middleware/quotaGuard.js';
import { requireValidSession } from '../middleware/sessionGuard.js';
import { broadcastLanEvent } from '../realtime/socketHub.js';

const createStaffSchema = z.object({
  name: z.string().min(2),
  role: z.enum(['ADMIN', 'BARISTA', 'WAITER']),
  pin: z.string().min(4).max(12),
});

export async function staffRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/staff', { preHandler: [requireValidSession] }, async () => {
    const rows = db
      .prepare(
        `SELECT id, name, role, access_pin as accessPin, is_active as isActive, created_at as createdAt
         FROM staff_members WHERE is_active = 1 ORDER BY created_at ASC`
      )
      .all() as Array<Omit<StaffMember, 'isActive'> & { isActive: number }>;

    return {
      staff: rows.map((s) => ({ ...s, isActive: Boolean(s.isActive) })),
      quota: getQuotaSummary(),
    };
  });

  app.post(
    '/api/staff',
    { preHandler: [requireValidSession, enforceStaffQuota] },
    async (request, reply) => {
      const parsed = createStaffSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'INVALID_STAFF', details: parsed.error.flatten() });
      }

      const id = `stf-${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO staff_members (id, name, role, pin_hash, access_pin, is_active, created_at)
         VALUES (?, ?, ?, ?, ?, 1, ?)`
      ).run(
        id,
        parsed.data.name,
        parsed.data.role,
        hashPin(parsed.data.pin),
        parsed.data.pin,
        now
      );

      broadcastLanEvent('staff:updated', { staffId: id });
      return reply.code(201).send({ id, quota: getQuotaSummary() });
    }
  );

  app.delete(
    '/api/staff/:id',
    { preHandler: [requireValidSession] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const activeCount = Number(
        (
          db.prepare(`SELECT COUNT(*) as total FROM staff_members WHERE is_active = 1`).get() as {
            total: number;
          }
        ).total
      );

      if (activeCount <= 1) {
        return reply.code(400).send({
          error: 'LAST_STAFF_PROTECTED',
          message: 'Não é possível remover o último funcionário ativo do café.',
        });
      }

      db.prepare(`UPDATE staff_members SET is_active = 0 WHERE id = ?`).run(id);
      broadcastLanEvent('staff:updated', { staffId: id, removed: true });
      return { ok: true, quota: getQuotaSummary() };
    }
  );
}
