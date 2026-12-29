import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

export const ENV = {
  HOST: process.env.HOST ?? '0.0.0.0',
  PORT: Number(process.env.PORT ?? 3000),
  ENFORCE_LAN_ONLY: (process.env.ENFORCE_LAN_ONLY ?? 'true') === 'true',
  CAFE_ID: process.env.CAFE_ID ?? 'lumar-cafe-01',
  CAFE_SLUG: process.env.CAFE_SLUG ?? 'lumar-coffe',
  CAFE_NAME: process.env.CAFE_NAME ?? 'LumarCoffe — Torrefação & Pastelaria',
  SQLITE_DB_PATH: process.env.SQLITE_DB_PATH ?? './data/lumarcoffe.sqlite',
  SESSION_SECRET: process.env.SESSION_SECRET ?? 'dev-local-lumarcoffe-secret',
};
