// Menú genérico de letras estilo DCSS (inventario, recoger, soltar). Sin clases: devuelve un objeto
// { onKey(e) → 'close' | undefined, render() → html } que client.js muestra en el panel superpuesto.
//
// opts:
//   title       texto del encabezado
//   items()     función que devuelve [{id, name, group, equipped, letter?}] (se llama en cada render: siempre al día)
//   multi       true = marcar varios (letra o Espacio marca, `,` marca/desmarca todos, Enter confirma)
//   onPick(it)  selección simple (letra o Enter sobre el cursor)
//   onConfirm(ids)  multi: ids marcados (o el del cursor si no hay marcados)
//   help        línea de ayuda al pie
//   pass        true = una letra que no elige nada devuelve 'pass' (menús de la columna: se cierran y la tecla va al mapa)
//   info(it)    html del detalle de la fila del cursor: el menú va en dos columnas | lista | info | (.split)
import { menuDir, esc } from './keys.js';

export const letterFor = (i) => (i < 26 ? String.fromCharCode(97 + i) : String.fromCharCode(65 + i - 26));
// Cada fila puede traer su propia letra (`it.letter`, p. ej. la del inventario en los menús w/W);
// si no, se asigna por posición.
const letterOf = (it, i) => it.letter ?? letterFor(i);

export function menu(opts) {
  const m = { cursor: 0, marked: new Set() };

  m.onKey = (e) => {
    const list = opts.items();
    if (e.key === 'Escape') return 'close';
    const dir = menuDir(e);
    if (dir) {
      if (list.length) m.cursor = (m.cursor + dir[1] + list.length) % list.length;
      return;
    }
    const cur = list[Math.min(m.cursor, list.length - 1)];
    if (opts.multi) {
      if (e.key === ',') {
        const all = list.every((it) => m.marked.has(it.id));
        list.forEach((it) => (all ? m.marked.delete(it.id) : m.marked.add(it.id)));
        return;
      }
      if (e.key === ' ' && cur) return void toggle(cur.id);
      if (e.key === 'Enter') {
        const ids = m.marked.size ? [...m.marked] : cur ? [cur.id] : [];
        if (ids.length) opts.onConfirm(ids);
        return 'close';
      }
    } else if (e.key === 'Enter' && cur) {
      return opts.onPick(cur);
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const i = e.key.length === 1 ? list.findIndex((it, idx) => letterOf(it, idx) === e.key) : -1;
    if (i < 0) return opts.pass && e.key.length === 1 ? 'pass' : undefined;
    m.cursor = i;
    return opts.multi ? void toggle(list[i].id) : opts.onPick(list[i]);
  };

  const toggle = (id) => (m.marked.has(id) ? m.marked.delete(id) : m.marked.add(id));

  m.render = () => {
    const list = opts.items();
    m.cursor = Math.max(0, Math.min(m.cursor, list.length - 1));
    const html = `<div class="menu-title">${esc(opts.title)}</div>`;
    let body = list.length ? '' : '<div class="menu-empty">(vacío)</div>';
    let group = null;
    list.forEach((it, i) => {
      if (it.group !== group) {
        group = it.group;
        body += `<div class="menu-group">${esc(group)}</div>`;
      }
      const cls = [i === m.cursor ? 'cur' : '', it.equipped ? 'eq' : ''].join(' ');
      const sep = m.marked.has(it.id) ? '+' : '-';
      body += `<div class="${cls}">${letterOf(it, i)} ${sep} ${esc(it.name)}${it.equipped ? ' (equipado)' : ''}</div>`;
    });
    if (opts.info) body = `<div class="split"><div class="split-list">${body}</div><div class="split-info">${list[m.cursor] ? opts.info(list[m.cursor]) : ''}</div></div>`;
    return html + body + `<div class="menu-help">${esc(opts.help)}</div>`;
  };

  return m;
}
