import { DatabaseSync } from 'node:sqlite';
import { deflateSync, inflateSync } from 'node:zlib';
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
  DROP TABLE IF EXISTS world; -- formato viejo (filas de texto), reemplazado por world_meta + chunks
  CREATE TABLE IF NOT EXISTS world_meta (
    id       INTEGER PRIMARY KEY CHECK (id = 1),
    seed     INTEGER NOT NULL,
    width    INTEGER NOT NULL,
    height   INTEGER NOT NULL,
    params   TEXT NOT NULL,
    macro    BLOB NOT NULL,
    features BLOB NOT NULL,
    spawn_x  INTEGER NOT NULL,
    spawn_y  INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS chunks (
    cx   INTEGER NOT NULL,
    cy   INTEGER NOT NULL,
    data BLOB NOT NULL,
    PRIMARY KEY (cx, cy)
  ) WITHOUT ROWID;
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
  chunk: db.prepare('SELECT data FROM chunks WHERE cx = ? AND cy = ?'),
  saveChunk: db.prepare('INSERT OR REPLACE INTO chunks (cx, cy, data) VALUES (?, ?, ?)'),
};

// Guarda el mundo (meta + mapa macro comprimido), borra los chunks y resetea las posiciones
// de todos los jugadores (las cuentas se conservan).
export function saveWorld(w) {
  db.exec('BEGIN');
  try {
    db.prepare(`INSERT OR REPLACE INTO world_meta (id, seed, width, height, params, macro, features, spawn_x, spawn_y)
                VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(w.seed, w.width, w.height, JSON.stringify(w.params), deflateSync(w.macro),
        deflateSync(JSON.stringify(w.features)), w.spawn.x, w.spawn.y);
    db.exec('DELETE FROM chunks');
    db.exec('UPDATE users SET x = NULL, y = NULL');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function loadWorld() {
  const r = db.prepare('SELECT * FROM world_meta WHERE id = 1').get();
  if (!r) return null;
  return {
    seed: r.seed, width: r.width, height: r.height, params: JSON.parse(r.params),
    macro: new Uint8Array(inflateSync(r.macro)),
    features: JSON.parse(inflateSync(r.features).toString()),
    spawn: { x: r.spawn_x, y: r.spawn_y },
  };
}

// Chunks de tiles: Uint8Array (código ASCII del id del tile) comprimido con deflate.
export function loadChunk(cx, cy) {
  const r = q.chunk.get(cx, cy);
  return r ? new Uint8Array(inflateSync(r.data)) : null;
}
export const saveChunk = (cx, cy, bytes) => q.saveChunk.run(cx, cy, deflateSync(bytes));

export const createUser =(username, hash, salt) =>
  Number(q.insertUser.run(username, hash, salt).lastInsertRowid);
export const getUserByName = (username) => q.userByName.get(username);
export const getUserById = (id) => q.userById.get(id);
export const savePosition = (id, x, y) => q.savePos.run(x, y, id);
export const createSession = (token, userId) => q.insertSession.run(token, userId);
export const getUserByToken = (token) => q.userByToken.get(token);
