import cors from '@fastify/cors';
import Fastify from 'fastify';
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

  await app.listen({ host: ENV.HOST, port: ENV.PORT });

  const io = new SocketIOServer(app.server, {
    cors: { origin: '*' },
  });
  registerSocketServer(io);

  console.log(`\n☕ LumarCoffe LAN Server ativo em http://${ENV.HOST}:${ENV.PORT}`);
  console.log(`   Isolamento Estrito LAN: ${ENV.ENFORCE_LAN_ONLY ? 'ATIVO' : 'DESATIVADO'}`);
}

bootstrap().catch((err) => {
  console.error('Erro fatal ao iniciar servidor LumarCoffe:', err);
  process.exit(1);
});
