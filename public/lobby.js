// Lobby (portada): iniciar sesión o registrarse y ver quién juega, totales, mundo y ranking (GET /api/lobby, cada 10 s).
// El token queda en sessionStorage (por pestaña) y lo usan personajes.html y juego.html.
import { esc } from './ui/keys.js';

const $ = (id) => document.getElementById(id);
const REFRESH_MS = 10_000;

// Duración legible: 45 s, 12 min, 3 h 05 min.
function ago(ms) {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}
const name = (p) => (p.ghost ? `<span class="ghost">${esc(p.name)} †</span>` : esc(p.name));
const stat = (label, value) => `<span>${label}: <b>${esc(value)}</b></span>`;

async function refresh() {
  let d;
  try {
    d = await (await fetch('/api/lobby')).json();
  } catch {
    $('updated').textContent = 'Sin conexión con el servidor.';
    return;
  }
  $('online').innerHTML = d.online.length
    ? d.online.map((p) => `<tr><td>${name(p)}</td><td class="num">${p.level}</td><td>${esc(p.title)}</td>`
      + `<td>${esc(p.place ?? '—')}</td><td>${ago(d.now - p.since)}</td><td>${p.idle >= 60_000 ? ago(p.idle) : ''}</td></tr>`).join('')
    : '<tr><td colspan="6" class="empty">Nadie juega ahora.</td></tr>';
  const s = d.server, w = d.world;
  $('server-stats').innerHTML = [
    stat('Cuentas', s.accounts), stat('Personajes', s.characters), stat('Fantasmas', s.ghosts),
    stat('Conectados', s.online), stat('Récord', s.onlineMax),
  ].join(' · ');
  $('world-stats').innerHTML = [
    w.arena ? stat('Modo', 'arena de pruebas') : stat('Semilla', w.seed),
    stat('Tamaño', `${w.width}×${w.height} m`), stat('Chunks explorados', s.chunks), stat('Construcciones', s.builds),
    stat('Fogatas encendidas', w.fires), stat('Criaturas vivas', w.creatures),
  ].join(' · ');
  $('ranking-list').innerHTML = d.ranking.length
    ? d.ranking.map((p, i) => `<tr><td class="num">${i + 1}</td><td>${name(p)}</td><td class="num">${p.level}</td><td>${esc(p.title)}</td></tr>`).join('')
    : '<tr><td colspan="4" class="empty">Todavía no hay personajes.</td></tr>';
  $('updated').textContent = `Actualizado ${new Date(d.now).toLocaleTimeString('es')}.`;
}

// Sesión: con token, en lugar del formulario se muestra "usuario · Personajes · Salir".
function showSession() {
  const user = sessionStorage.getItem('username');
  const logged = !!sessionStorage.getItem('token');
  $('login-form').hidden = logged;
  $('session').hidden = !logged;
  if (logged) $('session').innerHTML = `${esc(user ?? '')} · <a href="personajes.html">Personajes</a> · <a href="#" id="logout">Salir</a>`;
}

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const action = e.submitter?.dataset.action ?? 'login';
  const res = await fetch(`/api/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: $('username').value, password: $('password').value }),
  });
  const data = await res.json();
  if (data.error) return ($('login-error').textContent = data.error);
  sessionStorage.setItem('token', data.token);
  sessionStorage.setItem('username', data.username);
  location.href = 'personajes.html';
});

$('session').addEventListener('click', async (e) => {
  if (e.target.id !== 'logout') return;
  e.preventDefault();
  const token = sessionStorage.getItem('token');
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('username');
  showSession();
  await fetch('/api/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
});

showSession();
refresh();
setInterval(refresh, REFRESH_MS);
