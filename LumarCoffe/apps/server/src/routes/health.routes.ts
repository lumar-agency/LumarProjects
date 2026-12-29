import type { FastifyInstance } from 'fastify';
import os from 'node:os';
import { ENV } from '../config/env.js';
import { db } from '../db/connection.js';

function getLocalLanUrls(port: number): string[] {
  const urls: string[] = [];
  const nets = os.networkInterfaces();
  for (const addrs of Object.values(nets)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        urls.push(`http://${addr.address}:${port}`);
      }
    }
  }
  return urls;
}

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
      lanUrls: getLocalLanUrls(ENV.PORT),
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
