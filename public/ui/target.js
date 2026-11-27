// Apuntado estilo DCSS para disparar (f) o arrojar (F). No es un panel: en vez de tapar el mapa marca
// casillas (marks()) y deja una línea de ayuda (hint()) en la barra de estado.
//
// ctx: { me() → {x, y}, targets() → entidades a las que se puede apuntar (más cercana primero),
//        isOpaque(x, y), last: {id} (objetivo recordado entre disparos) }
// opts: { title, max (alcance en casillas), onFire(x, y) }
import { dirOf } from './keys.js';
import { line } from '../fov.js';

const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function targetView(ctx, opts) {
  const me = ctx.me();
  const list = ctx.targets();
  const first = list.find((p) => p.id === ctx.last.id) ?? list[0];
  const cur = first ? { x: first.x, y: first.y } : { x: me.x, y: me.y };
  let idx = first ? list.indexOf(first) : -1;

  const fire = () => {
    if (cur.x === me.x && cur.y === me.y) return;
    ctx.last.id = list.find((p) => p.x === cur.x && p.y === cur.y)?.id ?? ctx.last.id;
    opts.onFire(cur.x, cur.y);
    return 'close';
  };

  return {
    onKey(e) {
      if (e.key === 'Escape') return 'close';
      if (e.key === 'Enter' || e.key === 'f' || e.key === '.') return fire();
      if ((e.key === 'Tab' || e.key === ' ') && list.length) {
        idx = (idx + (e.shiftKey ? list.length - 1 : 1)) % list.length;
        [cur.x, cur.y] = [list[idx].x, list[idx].y];
        return;
      }
      const d = dirOf(e);
      if (d) [cur.x, cur.y] = [cur.x + d[0], cur.y + d[1]];
    },
    // Map "x,y" → clase CSS: recorrido (aim-path), objetivo (aim-target), fuera de alcance (aim-far).
    marks() {
      const m = new Map();
      let blocked = false;
      for (const [x, y] of line(me.x, me.y, cur.x, cur.y).slice(1)) {
        const far = blocked || dist(me, { x, y }) > opts.max;
        m.set(`${x},${y}`, x === cur.x && y === cur.y ? (far ? 'aim-far' : 'aim-target') : far ? 'aim-far' : 'aim-path');
        if (ctx.isOpaque(x, y)) blocked = true; // detrás de algo opaco el proyectil no llega
      }
      return m;
    },
    hint: () => `${opts.title} (alcance ${opts.max}) · Tab/Espacio: siguiente objetivo · hjkl yubn / flechas / numpad: mover · f / Enter: lanzar · Esc: cancelar`,
    render: () => '',
  };
}
