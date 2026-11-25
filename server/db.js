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

export const createUser = (username, hash, salt) =>
  Number(q.insertUser.run(username, hash, salt).lastInsertRowid);
export const getUserByName = (username) => q.userByName.get(username);
export const getUserById = (id) => q.userById.get(id);
export const savePosition = (id, x, y) => q.savePos.run(x, y, id);
export const createSession = (token, userId) => q.insertSession.run(token, userId);
export const getUserByToken = (token) => q.userByToken.get(token);
