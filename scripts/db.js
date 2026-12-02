// Herramientas de la base de datos (data/game.db). Uso: npm run db -- <comando>
//   backup               copia consistente -> backups/game-AAAAMMDD-HHMMSS.db (sirve con el servidor en marcha)
//   dump [archivo.sql]   dump SQL de texto (por defecto backups/game-AAAAMMDD-HHMMSS.sql)
//   restore <archivo>    restaura desde .db o .sql (SERVIDOR DETENIDO; antes respalda la base actual)
//   revoke-sessions      borra todas las sesiones (todos deben volver a iniciar sesión)
//   list                 lista los respaldos
//   role [usuario rol]   cambia el rol de una cuenta (jugador, mod, admin); sin argumentos lista mods y admins
//   users [texto]        lista las cuentas (filtra por usuario o personaje)
//   user <usuario|pj>    datos de una cuenta: rol, ban, sesión y personajes
//   passwd <usuario> [c] cambia la contraseña (sin c genera una) y cierra sus sesiones
//   ban <usuario> <días|para_siempre|0> [motivo]   banea (0 = quitar) y cierra sus sesiones
//   delete-user <usuario> <usuario>   borra la cuenta y todo lo suyo (SERVIDOR DETENIDO; respalda antes)
// No importa server/db.js a propósito: ese módulo abre la base al cargarse y restore necesita reemplazarla.
import { DatabaseSync } from 'node:sqlite';
import { scryptSync, randomBytes } from 'node:crypto';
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
                       Vale desde el próximo inicio de sesión (sirve con el servidor en marcha)
  users [texto]                         lista las cuentas: rol, ban y personajes (con texto, solo las que lo
                                        contienen en el usuario o en un personaje)
  user <usuario|personaje>              rol, ban, sesión activa y personajes de la cuenta
  passwd <usuario> [contraseña]         cambia la contraseña (sin ella genera una y la muestra); cierra sus sesiones
  ban <usuario> <días|para_siempre|0> [motivo]
                                        no puede iniciar sesión (0 = quitar el ban); cierra sus sesiones. Si está
                                        jugando sigue hasta desconectarse: para sacarlo ya, /banear en el juego
  delete-user <usuario> <usuario>       borra la cuenta, sus personajes, objetos y mascotas (el usuario dos veces
                                        para confirmar; con el servidor DETENIDO; respalda antes)`;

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

// ---------- Cuentas ----------
// Las columnas del ban las crea server/db.js al arrancar; se repiten aquí por si el servidor nunca arrancó con ellas.
function openUsers() {
  requireDb();
  const db = new DatabaseSync(DB);
  const cols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!cols.includes('role')) { db.close(); fail('La base todavía no tiene roles: arranca el servidor una vez (npm start) para migrarla.'); }
  if (!cols.includes('banned_until')) {
    db.exec('ALTER TABLE users ADD COLUMN banned_until INTEGER');
    db.exec('ALTER TABLE users ADD COLUMN ban_reason TEXT');
  }
  return db;
}
// La cuenta por su usuario o por el nombre de uno de sus personajes.
function findUser(db, name) {
  if (!name) { db.close(); fail('Falta el usuario.'); }
  const u = db.prepare('SELECT * FROM users WHERE username = ?').get(name)
    ?? db.prepare('SELECT u.* FROM characters c JOIN users u ON u.id = c.user_id WHERE c.name = ?').get(name);
  if (!u) { db.close(); fail(`No existe la cuenta ni el personaje ${name}.`); }
  return u;
}
const fecha = (ms) => new Date(ms).toLocaleString('es');
const banOf = (u) => (u.banned_until == null || (u.banned_until !== -1 && u.banned_until <= Date.now()) ? 'no'
  : `${u.banned_until === -1 ? 'para siempre' : `hasta el ${fecha(u.banned_until)}`}${u.ban_reason ? ` (${u.ban_reason})` : ''}`);

function users(filter) {
  const db = openUsers();
  const like = `%${filter ?? ''}%`;
  const rows = db.prepare(`SELECT u.*, (SELECT group_concat(name, ', ') FROM characters WHERE user_id = u.id) AS chars
    FROM users u WHERE u.username LIKE ? OR EXISTS (SELECT 1 FROM characters c WHERE c.user_id = u.id AND c.name LIKE ?)
    ORDER BY u.username`).all(like, like);
  db.close();
  if (!rows.length) return console.log(filter ? `Ninguna cuenta con "${filter}".` : 'No hay cuentas.');
  for (const u of rows) {
    const ban = banOf(u);
    console.log(`#${String(u.id).padEnd(4)} ${u.username.padEnd(16)} ${u.role.padEnd(7)} ${ban === 'no' ? '' : `[BAN ${ban}] `}${u.chars ?? '(sin personajes)'}`);
  }
  console.log(`${rows.length} cuenta(s).`);
}

function user(name) {
  const db = openUsers();
  const u = findUser(db, name);
  const sessions = db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?').get(u.id).n;
  const chars = db.prepare('SELECT id, name, x, y, stats, created FROM characters WHERE user_id = ? ORDER BY id').all(u.id);
  db.close();
  console.log(`Cuenta #${u.id} ${u.username}`);
  console.log(`  rol      ${u.role}`);
  console.log(`  creada   ${fecha(u.created * 1000)}`);
  console.log(`  ban      ${banOf(u)}`);
  console.log(`  sesión   ${sessions ? 'activa' : 'ninguna'}`);
  console.log(`  personajes (${chars.length}):`);
  for (const c of chars) {
    let s = {};
    try { s = JSON.parse(c.stats) ?? {}; } catch { /* stats rotos o NULL */ }
    const pos = c.x == null ? 'en el inicio' : `(${c.x}, ${c.y})`;
    console.log(`    #${c.id} ${c.name.padEnd(16)} nivel ${s.level ?? '?'}${s.ghost ? ' · fantasma' : ''} · ${pos} · creado ${fecha(c.created * 1000)}`);
  }
}

// Mismo hash que server/auth.js (scrypt, 64 bytes, salt de 16 bytes en hex): si uno cambia, cambiar el otro.
function passwd(name, pass) {
  if (pass !== undefined && (pass.length < 4 || pass.length > 128)) fail('La contraseña debe tener entre 4 y 128 caracteres.');
  const db = openUsers();
  const u = findUser(db, name);
  const pw = pass ?? randomBytes(6).toString('base64url');
  const salt = randomBytes(16).toString('hex');
  db.prepare('UPDATE users SET pass_hash = ?, salt = ? WHERE id = ?').run(scryptSync(pw, salt, 64).toString('hex'), salt, u.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u.id);
  db.close();
  console.log(`Contraseña de ${u.username} cambiada${pass ? '' : `: ${pw}`}. Sus sesiones se cerraron.`);
}

function ban(name, span, ...why) {
  const forever = span === 'para_siempre', days = Number(span);
  if (!forever && !(Number.isInteger(days) && days >= 0)) fail('Indica los días (0 = quitar el ban) o para_siempre.');
  const db = openUsers();
  const u = findUser(db, name);
  if (!forever && days === 0) {
    db.prepare('UPDATE users SET banned_until = NULL, ban_reason = NULL WHERE id = ?').run(u.id);
    db.close();
    return console.log(`${u.username} ya no está baneado.`);
  }
  const until = forever ? -1 : Date.now() + days * 86_400_000;
  db.prepare('UPDATE users SET banned_until = ?, ban_reason = ? WHERE id = ?').run(until, why.join(' ').slice(0, 80) || null, u.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u.id);
  const ban = banOf(db.prepare('SELECT * FROM users WHERE id = ?').get(u.id));
  db.close();
  console.log(`${u.username} baneado ${ban}. Sus sesiones se cerraron (si está jugando, sigue hasta desconectarse).`);
}

function deleteUser(name, confirm) {
  if (!name || confirm !== name) fail('Para confirmar, escribe el usuario dos veces: delete-user <usuario> <usuario>.');
  const db = openUsers();
  const u = db.prepare('SELECT * FROM users WHERE username = ?').get(name); // solo por usuario, nunca por personaje
  if (!u) { db.close(); fail(`No existe la cuenta ${name}.`); }
  db.close();
  console.log('Asegurate de que el servidor esté detenido.');
  console.log(`Base respaldada antes de borrar: ${backup()}`);
  // node:sqlite activa las claves foráneas: el borrado sigue en cascada a sesiones, personajes, sus objetos y mascotas
  // (con lo que llevan en las alforjas) y a la propiedad de lo construido (builds).
  const db2 = new DatabaseSync(DB);
  db2.prepare('DELETE FROM users WHERE id = ?').run(u.id);
  db2.close();
  console.log(`Cuenta ${u.username} borrada con sus personajes. Lo que construyó queda en el mapa sin dueño.`);
}

const [cmd, ...args] = process.argv.slice(2);
const commands = {
  backup, dump, restore, 'revoke-sessions': revokeSessions, list, role,
  users, user, passwd, ban, 'delete-user': deleteUser,
};
if (!Object.hasOwn(commands, cmd ?? '')) fail(cmd ? `Comando desconocido: ${cmd}` : 'Falta el comando.');
commands[cmd](...args);
