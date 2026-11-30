// Herramientas de la base de datos (data/game.db). Uso: npm run db -- <comando>
//   backup               copia consistente -> backups/game-AAAAMMDD-HHMMSS.db (sirve con el servidor en marcha)
//   dump [archivo.sql]   dump SQL de texto (por defecto backups/game-AAAAMMDD-HHMMSS.sql)
//   restore <archivo>    restaura desde .db o .sql (SERVIDOR DETENIDO; antes respalda la base actual)
//   revoke-sessions      borra todas las sesiones (todos deben volver a iniciar sesión)
//   list                 lista los respaldos
//   role [usuario rol]   cambia el rol de una cuenta (jugador, mod, admin); sin argumentos lista mods y admins
// No importa server/db.js a propósito: ese módulo abre la base al cargarse y restore necesita reemplazarla.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readdirSync, statSync, copyFileSync, rmSync, readFileSync, openSync, writeSync, closeSync } from 'node:fs';
import { join, dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DB = join(root, 'data', 'game.db');
const BACKUPS = join(root, 'backups');

const HELP = `Uso: npm run db -- <comando>
  backup               copia consistente en backups/ (funciona con el servidor en marcha)
  dump [archivo.sql]   dump SQL de texto (por defecto en backups/)
  restore <archivo>    restaura desde .db o .sql (con el servidor DETENIDO; respalda antes la base actual)
  revoke-sessions      borra todas las sesiones (todos deben volver a iniciar sesión)
  list                 lista los respaldos
  role [usuario rol]   cambia el rol de una cuenta (jugador, mod, admin); sin argumentos lista mods y admins.
                       Vale desde el próximo inicio de sesión (sirve con el servidor en marcha)`;

const fail = (msg) => { console.error(`${msg}\n\n${HELP}`); process.exit(1); };
const requireDb = () => { if (!existsSync(DB)) fail(`No existe la base ${DB}.`); };

function stamp() {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function backup() {
  requireDb();
  mkdirSync(BACKUPS, { recursive: true });
  const out = join(BACKUPS, `game-${stamp()}.db`);
  const db = new DatabaseSync(DB);
  db.exec(`VACUUM INTO '${out.replaceAll("'", "''")}'`); // copia atómica y compacta, respeta el WAL
  db.close();
  console.log(`Respaldo: ${out}`);
  return out;
}

// Valor de SQLite -> literal SQL.
function literal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number' || typeof v === 'bigint') return String(v);
  if (v instanceof Uint8Array) return `X'${Buffer.from(v).toString('hex')}'`;
  return `'${String(v).replaceAll("'", "''")}'`;
}

function dump(file) {
  requireDb();
  mkdirSync(BACKUPS, { recursive: true });
  const out = resolve(file ?? join(BACKUPS, `game-${stamp()}.sql`));
  const db = new DatabaseSync(DB, { readOnly: true });
  const fd = openSync(out, 'w');
  const line = (s) => writeSync(fd, s + '\n');

  const objects = db.prepare(
    "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'",
  ).all();
  line('PRAGMA foreign_keys=OFF;');
  line('BEGIN;');
  for (const t of objects.filter((o) => o.type === 'table')) {
    line(`${t.sql};`);
    for (const row of db.prepare(`SELECT * FROM "${t.name}"`).iterate()) {
      line(`INSERT INTO "${t.name}" VALUES(${Object.values(row).map(literal).join(',')});`);
    }
  }
  // Contadores de AUTOINCREMENT (la tabla se crea sola con la primera tabla AUTOINCREMENT).
  const hasSeq = db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'sqlite_sequence'").get();
  if (hasSeq) {
    line('DELETE FROM sqlite_sequence;');
    for (const r of db.prepare('SELECT name, seq FROM sqlite_sequence').iterate()) {
      line(`INSERT INTO sqlite_sequence VALUES(${literal(r.name)},${literal(r.seq)});`);
    }
  }
  for (const o of objects.filter((o) => o.type !== 'table')) line(`${o.sql};`); // índices, vistas, triggers
  line('COMMIT;');
  closeSync(fd);
  db.close();
  console.log(`Dump: ${out}`);
}

function restore(file) {
  if (!file) fail('Falta el archivo a restaurar.');
  const src = resolve(file), ext = extname(src);
  if (!existsSync(src)) fail(`No existe ${src}.`);
  if (ext !== '.db' && ext !== '.sql') fail('El archivo debe ser .db o .sql.');

  console.log('Asegurate de que el servidor esté detenido.');
  if (existsSync(DB)) console.log(`Base actual respaldada antes de restaurar: ${backup()}`);
  for (const f of [DB, `${DB}-wal`, `${DB}-shm`]) rmSync(f, { force: true });
  mkdirSync(dirname(DB), { recursive: true });

  if (ext === '.db') {
    copyFileSync(src, DB);
  } else {
    const db = new DatabaseSync(DB);
    db.exec(readFileSync(src, 'utf8'));
    db.close();
  }
  console.log(`Restaurado ${DB} desde ${src}`);
}

function revokeSessions() {
  requireDb();
  const db = new DatabaseSync(DB);
  const { changes } = db.prepare('DELETE FROM sessions').run();
  db.close();
  console.log(`Sesiones borradas: ${changes}. Todos los jugadores deben volver a iniciar sesión.`);
}

function list() {
  const files = existsSync(BACKUPS)
    ? readdirSync(BACKUPS).filter((f) => f.endsWith('.db') || f.endsWith('.sql')).sort()
    : [];
  if (!files.length) return console.log('No hay respaldos en backups/.');
  for (const f of files) {
    const s = statSync(join(BACKUPS, f));
    console.log(`${f.padEnd(28)} ${(s.size / 1024 / 1024).toFixed(2).padStart(9)} MB  ${s.mtime.toLocaleString('es')}`);
  }
}

// Rol de una cuenta. La columna `role` la crea server/db.js al arrancar (migración).
const ROLES = ['jugador', 'mod', 'admin'];
function role(user, value) {
  requireDb();
  const db = new DatabaseSync(DB);
  if (!db.prepare('PRAGMA table_info(users)').all().some((c) => c.name === 'role')) {
    db.close();
    fail('La base todavía no tiene roles: arranca el servidor una vez (npm start) para migrarla.');
  }
  if (!user) {
    const rows = db.prepare("SELECT username, role FROM users WHERE role != 'jugador' ORDER BY role, username").all();
    db.close();
    if (!rows.length) return console.log('No hay mods ni admins.');
    for (const r of rows) console.log(`${r.role.padEnd(6)} ${r.username}`);
    return;
  }
  if (!ROLES.includes(value)) { db.close(); fail(`Rol inválido: ${value ?? '(falta)'}. Usa ${ROLES.join(', ')}.`); }
  const { changes } = db.prepare('UPDATE users SET role = ? WHERE username = ?').run(value, user);
  db.close();
  if (!changes) fail(`No existe la cuenta ${user}.`);
  console.log(`${user} ahora es ${value}. Vale desde su próximo inicio de sesión.`);
}

const [cmd, arg, arg2] = process.argv.slice(2);
const commands = { backup, dump, restore, 'revoke-sessions': revokeSessions, list, role };
if (!commands[cmd]) fail(cmd ? `Comando desconocido: ${cmd}` : 'Falta el comando.');
commands[cmd](arg, arg2);
