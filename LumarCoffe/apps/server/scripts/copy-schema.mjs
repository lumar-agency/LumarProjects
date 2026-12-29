import fs from 'node:fs';
import path from 'node:path';

fs.mkdirSync(path.resolve('dist/db'), { recursive: true });
fs.copyFileSync(
  path.resolve('src/db/schema.sql'),
  path.resolve('dist/db/schema.sql')
);
