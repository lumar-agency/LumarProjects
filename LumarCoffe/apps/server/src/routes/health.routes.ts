import type { FastifyInstance } from 'fastify';
import { db } from '../db/connection.js';

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/health/lan', async (request) => {
    const cafe = db
      .prepare(`SELECT id, slug, name, theme_color, welcome_message FROM cafe_profile LIMIT 1`)
      .get() as {
      id: string;
      slug: string;
      name: string;
      theme_color: string;
      welcome_message: string;
    };

    return {
      ok: true,
      onCafeLan: true,
      clientIp: request.ip,
      serverTime: new Date().toISOString(),
      cafe: {
        id: cafe.id,
        slug: cafe.slug,
        name: cafe.name,
        themeColor: cafe.theme_color,
        welcomeMessage: cafe.welcome_message,
      },
    };
  });
}
