// Página de personajes: elegir con cuál jugar, crear uno nuevo (nombre + arquetipo) o borrar uno.
// Menú en dos columnas | lista | info de lo seleccionado |. Teclas: letra o Enter elige, flechas/numpad/Ctrl+j/k
// mueven (menuDir), n nuevo, D borrar, Esc vuelve. También con el ratón.
import { menuDir, esc } from './ui/keys.js';
import { letterFor } from './ui/menu.js';

const $ = (id) => document.getElementById(id);
const token = sessionStorage.getItem('token');
if (!token) location.replace('/');

let data = null;    // {username, max, characters, archetypes}
let mode = 'list';  // list | create | confirm
let cursor = 0;     // fila de la lista (personajes + "Nuevo personaje")
let arch = 0;       // arquetipo elegido al crear
let recreate = null; // personaje del formato anterior que se vuelve a crear (sin nombre nuevo)
let busy = false;

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) { // otro login de la cuenta invalidó este token
    sessionStorage.removeItem('token');
    location.replace('/');
    throw new Error('401');
  }
  return res.json();
}

async function load() {
  data = await api('GET', '/api/characters');
  $('user').textContent = data.username;
  cursor = Math.min(cursor, rows().length - 1);
  render();
}

// Filas de la lista: los personajes y, si queda lugar, "Nuevo personaje" (tecla n).
function rows() {
  const list = data.characters.map((c, i) => ({ key: letterFor(i), char: c }));
  if (data.characters.length < data.max) list.push({ key: 'n', create: true });
  return list;
}

const ABS = ['fue', 'des', 'con', 'int', 'sab', 'car'];
function charInfo(c) {
  if (c.recreate) return `${esc(c.name)}\n\nEs del formato anterior: hay que volver a crearlo.\nElige un arquetipo (pierde el inventario).`;
  const lines = [
    `<b>${esc(c.name)}</b>${c.online ? ' <span class="ok">(jugando)</span>' : ''}`,
    '',
    `Nivel ${c.level} · ${esc(c.title)}`,
  ];
  if (c.ghost) lines.push('<span class="ghost">Es un fantasma.</span>');
  lines.push(ABS.map((a) => `${a.toUpperCase()} ${c.ab[a]}`).join('  '), `Lugar: ${esc(c.place ?? 'sin entrar al mundo')}`, '', 'Enter: jugar · D: borrar');
  return lines.join('\n');
}

function render() {
  if (!data) return;
  const view = $('view');
  if (mode === 'create') {
    const a = data.archetypes[arch];
    const name = $('name')?.value ?? '';
    view.innerHTML = `<h2>${recreate ? `Recrear a ${esc(recreate.name)}` : 'Nuevo personaje'}</h2>`
      + (recreate ? '' : `<label>Nombre: <input id="name" maxlength="16" autocomplete="off" value="${esc(name)}"></label>`)
      + '<div class="split"><div class="split-list">'
      + data.archetypes.map((x, i) => `<div class="row${i === arch ? ' cur' : ''}" data-arch="${i}">${esc(x.name)}</div>`).join('')
      + `</div><div class="split-info"><b>${esc(a.name)}</b>\n\n${esc(a.text)}\n\n<span class="dim">Punto de partida, no una clase: luego entrenas lo que quieras. Al crear se tiran tus características (4d6, sin el menor).</span></div></div>`
      + '<p class="help">↑↓ / numpad / Ctrl+j k: arquetipo · Enter: crear · Esc: volver</p>';
    const input = $('name');
    if (input) { input.focus(); input.setSelectionRange(name.length, name.length); }
    return;
  }
  const list = rows();
  const cur = list[cursor];
  const info = mode === 'confirm'
    ? `¿Borrar a <b>${esc(cur.char.name)}</b> para siempre, con todo lo que lleva?\n\ns: sí · cualquier otra tecla: no`
    : cur?.create ? `Crear un personaje nuevo.\n\nTe quedan ${data.max - data.characters.length} de ${data.max}.`
      : cur ? charInfo(cur.char) : '';
  view.innerHTML = '<div class="split"><div class="split-list">'
    + list.map((r, i) => `<div class="row${i === cursor ? ' cur' : ''}" data-row="${i}">${r.key} - `
      + (r.create ? 'Nuevo personaje'
        : `${r.char.ghost ? `<span class="ghost">${esc(r.char.name)} †</span>` : esc(r.char.name)}`
          + (r.char.recreate ? ' <span class="dim">(a recrear)</span>' : ` <span class="dim">nv ${r.char.level}</span>`))
      + '</div>').join('')
    + `</div><div class="split-info">${info}</div></div>`
    + `<p class="help">letra o Enter: elegir · ↑↓ / numpad / Ctrl+j k: mover · n: nuevo · D: borrar · hasta ${data.max} personajes</p>`;
}

// Elegir una fila: jugar, crear o recrear.
function pick(r) {
  $('error').textContent = '';
  if (r.create || r.char.recreate) {
    recreate = r.create ? null : r.char;
    mode = 'create';
    arch = 0;
    return render();
  }
  location.href = `juego.html?pj=${r.char.id}`;
}

async function submitCreate() {
  if (busy) return;
  busy = true;
  const body = recreate ? { id: recreate.id, archetype: data.archetypes[arch].key }
    : { name: $('name').value.trim(), archetype: data.archetypes[arch].key };
  try {
    const res = await api('POST', '/api/characters', body);
    if (res.error) return ($('error').textContent = res.error);
    location.href = `juego.html?pj=${res.id}`;
  } finally {
    busy = false;
  }
}

async function remove(c) {
  const res = await api('DELETE', `/api/characters/${c.id}`);
  mode = 'list';
  $('error').textContent = res.error ?? '';
  await load();
}

document.addEventListener('keydown', (e) => {
  if (!data || e.metaKey || e.altKey) return;
  const dir = menuDir(e);
  if (mode === 'create') {
    if (e.key === 'Escape') { mode = 'list'; recreate = null; $('error').textContent = ''; return render(); }
    if (e.key === 'Enter') { e.preventDefault(); return void submitCreate(); }
    if (dir && dir[1]) {
      e.preventDefault();
      arch = (arch + dir[1] + data.archetypes.length) % data.archetypes.length;
      render();
    }
    return;
  }
  if (mode === 'confirm') {
    e.preventDefault();
    const c = rows()[cursor].char;
    if (e.key === 's' || e.key === 'S') return void remove(c);
    mode = 'list';
    return render();
  }
  const list = rows();
  if (dir) {
    if (dir[1]) { e.preventDefault(); cursor = (cursor + dir[1] + list.length) % list.length; render(); }
    return;
  }
  if (e.ctrlKey) return;
  if (e.key === 'Enter' && list[cursor]) return pick(list[cursor]);
  if (e.key === 'D' && list[cursor]?.char) { mode = 'confirm'; return render(); }
  const i = list.findIndex((r) => r.key === e.key);
  if (i >= 0) { cursor = i; pick(list[i]); }
});

$('view').addEventListener('click', (e) => {
  const row = e.target.closest('.row');
  if (!row) return;
  if (row.dataset.arch !== undefined) { arch = Number(row.dataset.arch); return render(); }
  cursor = Number(row.dataset.row);
  if (mode === 'list') pick(rows()[cursor]);
});
$('view').addEventListener('dblclick', (e) => { if (e.target.closest('[data-arch]')) submitCreate(); });

$('logout').addEventListener('click', async (e) => {
  e.preventDefault();
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('username');
  await fetch('/api/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
  location.replace('/');
});

load().catch(() => {});
