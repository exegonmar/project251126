import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dbPath = join(root, 'data', 'game.db');
mkdirSync(dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    username  TEXT NOT NULL UNIQUE COLLATE NOCASE,
    pass_hash TEXT NOT NULL,
    salt      TEXT NOT NULL,
    x         INTEGER,
    y         INTEGER,
    created   INTEGER NOT NULL DEFAULT (unixepoch())
  );
  CREATE TABLE IF NOT EXISTS world (
    id      INTEGER PRIMARY KEY CHECK (id = 1),
    seed    INTEGER NOT NULL,
    width   INTEGER NOT NULL,
    height  INTEGER NOT NULL,
    rows    TEXT NOT NULL,
    spawn_x INTEGER NOT NULL,
    spawn_y INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token   TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created INTEGER NOT NULL DEFAULT (unixepoch())
  );
`);

const q = {
  insertUser: db.prepare('INSERT INTO users (username, pass_hash, salt) VALUES (?, ?, ?)'),
  userByName: db.prepare('SELECT * FROM users WHERE username = ?'),
  userById: db.prepare('SELECT * FROM users WHERE id = ?'),
  savePos: db.prepare('UPDATE users SET x = ?, y = ? WHERE id = ?'),
  insertSession: db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)'),
  userByToken: db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?'),
};

// Guarda el mundo y resetea las posiciones de todos los jugadores (las cuentas se conservan).
export function saveWorld(w) {
  db.exec('BEGIN');
  try {
    db.prepare('INSERT OR REPLACE INTO world (id, seed, width, height, rows, spawn_x, spawn_y) VALUES (1, ?, ?, ?, ?, ?, ?)')
      .run(w.seed, w.width, w.height, w.rows.join('\n'), w.spawn.x, w.spawn.y);
    db.exec('UPDATE users SET x = NULL, y = NULL');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function loadWorld() {
  const r = db.prepare('SELECT * FROM world WHERE id = 1').get();
  if (!r) return null;
  return { seed: r.seed, width: r.width, height: r.height, rows: r.rows.split('\n'), spawn: { x: r.spawn_x, y: r.spawn_y } };
}

export const createUser =(username, hash, salt) =>
  Number(q.insertUser.run(username, hash, salt).lastInsertRowid);
export const getUserByName = (username) => q.userByName.get(username);
export const getUserById = (id) => q.userById.get(id);
export const savePosition = (id, x, y) => q.savePos.run(x, y, id);
export const createSession = (token, userId) => q.insertSession.run(token, userId);
export const getUserByToken = (token) => q.userByToken.get(token);
