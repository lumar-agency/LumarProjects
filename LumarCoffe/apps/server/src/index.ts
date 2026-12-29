import cors from '@fastify/cors';
import Fastify from 'fastify';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server as SocketIOServer } from 'socket.io';
import { ENV } from './config/env.js';
import { initializeDatabase } from './db/connection.js';
import { lanOnlyGuard } from './middleware/lanOnlyGuard.js';
import { registerSocketServer } from './realtime/socketHub.js';
import { authRoutes } from './routes/auth.routes.js';
import { healthRoutes } from './routes/health.routes.js';
import { layoutRoutes } from './routes/layout.routes.js';
import { ordersRoutes } from './routes/orders.routes.js';
import { planRoutes } from './routes/plan.routes.js';
import { staffRoutes } from './routes/staff.routes.js';
import { stockRoutes } from './routes/stock.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDistDir = path.resolve(__dirname, '../../web/dist');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

async function bootstrap() {
  initializeDatabase();

  const app = Fastify({ logger: true });

  await app.register(cors, {
    origin: true,
    credentials: true,
  });

  app.addHook('onRequest', lanOnlyGuard);

  await app.register(healthRoutes);
  await app.register(authRoutes);
  await app.register(layoutRoutes);
  await app.register(stockRoutes);
  await app.register(staffRoutes);
  await app.register(ordersRoutes);
  await app.register(planRoutes);

  // Serve o frontend PWA diretamente na mesma porta LAN (http://<IP-DO-CAFE>:3000)
  // para todos os dispositivos na rede verem exatamente a mesma base de dados em tempo real!
  app.setNotFoundHandler(async (request, reply) => {
    if (request.url.startsWith('/api/')) {
      return reply.code(404).send({ error: 'API_ROUTE_NOT_FOUND' });
    }

    if (!fs.existsSync(webDistDir)) {
      return reply.code(404).send({
        message: 'Build web não encontrado. Execute "npm run build" para servir na porta 3000 ou use a porta 5173 em dev.',
      });
    }

    const cleanPath = request.url.split('?')[0].replace(/^\/+/, '');
    const candidate = path.resolve(webDistDir, cleanPath || 'index.html');
    const safeFile =
      candidate.startsWith(webDistDir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
        ? candidate
        : path.join(webDistDir, 'index.html');

    const ext = path.extname(safeFile).toLowerCase();
    reply.header('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');
    return reply.send(fs.readFileSync(safeFile));
  });

  await app.listen({ host: ENV.HOST, port: ENV.PORT });

  const io = new SocketIOServer(app.server, {
    cors: { origin: '*' },
  });
  registerSocketServer(io);

  console.log(`\n===========================================================`);
  console.log(` ☕ LumarCoffe LAN Server Unificado (API + Web + WebSockets)`);
  console.log(`===========================================================`);
  console.log(`   Localhost : http://localhost:${ENV.PORT}`);
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const addr of addrs ?? []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        console.log(`   Rede Wi-Fi: http://${addr.address}:${ENV.PORT}  <-- Abra nos telemóveis/tablets da rede!`);
      }
    }
  }
  console.log(`   Isolamento Estrito LAN: ${ENV.ENFORCE_LAN_ONLY ? 'ATIVO' : 'DESATIVADO'}\n`);
}

bootstrap().catch((err) => {
  console.error('Erro fatal ao iniciar servidor LumarCoffe:', err);
  process.exit(1);
});
