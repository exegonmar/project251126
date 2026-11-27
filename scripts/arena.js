// Arena de pruebas: `npm run arena`. Levanta el servidor del juego con un mundo fijo (círculo de piedra,
// server/world/arena.js) y una base aparte (data/arena.db) que se borra en cada arranque.
// Habilita los comandos de chat de server/arena.js (/ayuda). Puerto: ARENA_PORT o 3002 (distinto del
// juego, así la sesión del navegador no se mezcla).
import { rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
for (const f of ['arena.db', 'arena.db-wal', 'arena.db-shm']) rmSync(join(root, 'data', f), { force: true });

process.env.ARENA = '1';
process.env.DB_FILE = 'data/arena.db';
process.env.PORT = process.env.ARENA_PORT || '3002';

// Import dinámico: db.js y map.js leen las variables de entorno al cargarse.
await import('../server/index.js');

const url = `http://localhost:${process.env.PORT}`;
const [cmd, ...args] = process.platform === 'darwin' ? ['open'] : process.platform === 'win32' ? ['cmd', '/c', 'start', ''] : ['xdg-open'];
spawn(cmd, [...args, url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
