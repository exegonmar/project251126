import { scryptSync, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { createUser, getUserByName, createSession, deleteSessionsOf, banText } from './db.js';

export const USERNAME_RE = /^[a-zA-Z0-9_]{3,16}$/; // también para nombres de personaje

function hash(password, salt) {
  return scryptSync(password, salt, 64).toString('hex');
}

// Una sesión por cuenta: el login nuevo invalida los tokens anteriores (index.js además expulsa al que juega).
function newSession(userId) {
  deleteSessionsOf(userId);
  const token = randomUUID();
  createSession(token, userId);
  return token;
}

export function register(username, password) {
  if (typeof username !== 'string' || !USERNAME_RE.test(username))
    return { error: 'Usuario inválido (3-16 caracteres: letras, números, _)' };
  if (typeof password !== 'string' || password.length < 4 || password.length > 128)
    return { error: 'La contraseña debe tener entre 4 y 128 caracteres' };
  if (getUserByName(username)) return { error: 'El usuario ya existe' };
  const salt = randomBytes(16).toString('hex');
  const id = createUser(username, hash(password, salt), salt);
  return { token: newSession(id), username, id };
}

export function login(username, password) {
  if (typeof username !== 'string' || typeof password !== 'string')
    return { error: 'Credenciales inválidas' };
  const user = getUserByName(username);
  if (!user) return { error: 'Usuario o contraseña incorrectos' };
  const a = Buffer.from(hash(password, user.salt), 'hex');
  const b = Buffer.from(user.pass_hash, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b))
    return { error: 'Usuario o contraseña incorrectos' };
  const ban = banText(user); // después de la contraseña: no revela a cualquiera si la cuenta está baneada
  if (ban) return { error: ban };
  return { token: newSession(user.id), username: user.username, id: user.id };
}
