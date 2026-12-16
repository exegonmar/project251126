// Mirar (tecla x, estilo CDDA; X: igual, con la cámara en el cursor): lista lateral de lo que se ve (criaturas, jugadores y montones, el más cercano
// primero) y un cursor libre que describe la casilla arriba de esa lista. Solo cliente: usa lo que ya llegó
// (tiles del catálogo, entidades con su `mood`, estados y objetos de los montones). Como el apuntado, marca la casilla
// (marks()) en lugar de tapar el mapa; `side` pide que el panel de la lista vaya a la derecha.
//
// ctx: { me() → {x, y}, things() → entidades visibles (sin uno mismo), tile(x, y) → tile del catálogo o undefined,
//        seen(x, y), known(x, y) (visible ahora / visto alguna vez), catalog(), damage(x, y) (etapa de daño 0-3), act(x, y) (menú de acciones de esa casilla),
//        areaAct(x0, y0, x1, y1) (menú de lo que se encadena en un área), go(x, y) (ir hasta ahí: x otra vez),
//        resources() → casillas visibles con trabajo (no el agua): [{id, x, y, glyph, color, tile}] (vista Recursos, tecla /) }
// Enter: lo que se puede hacer en la casilla del cursor (recoger, talar, revisar una trampa, pescar…).
// Shift + dirección elige un área (rectángulo entre el ancla y el cursor, hasta AREA_SIDE por lado); Enter con un área
// abre lo que se puede encadenar en ella (ctx.areaAct). Mover sin Shift, Tab o Esc la sueltan.
import { dirOf, shiftDir, esc } from './keys.js';

export const AREA_SIDE = 15;

// Vistas de la lista «A la vista» (tecla /): de dónde sale cada una. Recursos son casillas (ctx.resources), no entidades.
const VIEWS = [
  { name: 'todo', of: (ctx) => ctx.things() },
  { name: 'seres', of: (ctx) => ctx.things().filter((p) => p.kind === 'player' || p.kind === 'creature') },
  { name: 'en el suelo', of: (ctx) => ctx.things().filter((p) => p.kind === 'pile') },
  { name: 'recursos', of: (ctx) => ctx.resources?.() ?? [] },
  { name: 'vehículos', of: (ctx) => ctx.things().filter((p) => p.kind === 'vehicle') },
];
let view = 0; // la última vista elegida: se recuerda al volver a mirar (en la sesión)

const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const COMPASS = { '0,-1': 'N', '1,-1': 'NE', '1,0': 'E', '1,1': 'SE', '0,1': 'S', '-1,1': 'SO', '-1,0': 'O', '-1,-1': 'NO' };
const towards = (me, p) => COMPASS[`${Math.sign(p.x - me.x)},${Math.sign(p.y - me.y)}`] ?? 'aquí';
// Estados de una entidad que se nombran (los mismos que anima STATUS en client.js).
const STATES = [
  ['down', 'en el suelo'], ['hidden', 'oculto'], ['under', 'bajo el agua'], ['grappled', 'agarrado'], ['net', 'enredado'], ['prone', 'derribado'],
  ['swim', 'nadando'], ['tree', 'trepado (árbol o muro)'], ['jailed', 'preso'], ['guard', 'guardia de la ciudad'], ['vendor', 'vendedor de la ciudad'], ['sick', 'enfermo'], ['resting', 'descansando'], ['running', 'corriendo'], ['tied', 'atada con una correa'], ['lassoed', 'enlazado'],
];
const MOODS = { hostil: 'hostil', alerta: 'avisa', huye: 'huye', relevo: 'en el relevo (dejó su puesto)', picando: 'picando una veta', talando: 'talando un árbol' };

// read: Supervivencia de quien mira tomando 10 (grados, fase 5.2c: leer animales; temperamento con 15, hambre con 20).
const PRINT_DIRS = ['este', 'noreste', 'norte', 'noroeste', 'oeste', 'suroeste', 'sur', 'sureste'];
const printText = (pr) => {
  const age = pr.age + Date.now() - pr.at, fresh = age < 2 * 60_000 ? 'frescas' : age < 10 * 60_000 ? 'recientes' : age < 20 * 60_000 ? 'viejas' : 'muy viejas';
  const dir = pr.dx || pr.dy ? `, hacia el ${PRINT_DIRS[(Math.round(Math.atan2(-pr.dy, pr.dx) / (Math.PI / 4)) + 8) % 8]}` : '';
  return `huellas ${fresh} de ${pr.name}${dir}`;
};
const TEMPERS = { asustadizo: 'asustadizo: huye', defensivo: 'se defiende si lo atacan', territorial: 'territorial: echa a quien se acerca', depredador: 'depredador: caza', hostil: 'hostil: ataca' };
function entText(p, catalog, read = 10) {
  if (p.kind === 'pile') {
    const it = (p.items ?? []).map((i) => (i.qty > 1 ? `${i.qty} ${catalog[i.base]?.plural ?? catalog[i.base]?.name}` : catalog[i.base]?.name));
    return `en el suelo: ${it.join(', ')}`;
  }
  if (p.furniture) return `${p.name} (lo están arrastrando; G para agarrarlo si lo sueltan)`; // vehículos, fase 4
  if (p.kind === 'vehicle') {
    const part = p.drive ? (p.rear ? ' (la caja)' : ' (el pescante)') : p.boat ? (p.rear ? ' (asiento de pasajero)' : ' (proa: se rema desde aquí)') : ''; // fase 3: las piezas de la carreta; embarcaciones
    const how = [!p.noPush && 'G lo agarra', 'o abre su carga', p.draft && !p.pushed && !p.rear && 'Enter para engancharle tu animal',
      p.drive && !p.rear && !p.driven && 'Enter para subir al pescante', p.boat && !p.seated && 'Enter para subir a bordo'].filter(Boolean).join(', ');
    return `${p.name}${part} (${p.cargo ? `carga ${p.cargo}/${p.maxLb} lb` : `sin carga, lleva hasta ${p.maxLb} lb`}${p.towed ? ', enganchado a un animal' : p.pushed ? ', alguien lo empuja' : ''}${p.driven && !p.boat ? ', con conductor' : ''}${p.seated ? ', alguien va sentado' : ''}; ${how})`;
  }
  const st = STATES.filter(([k]) => p[k]).map(([, t]) => t);
  if (p.mood) st.unshift(MOODS[p.mood] ?? p.mood);
  if (p.owner) st.unshift(`mascota de ${p.owner}${p.bond ? `, ${p.bond}` : ''}`); // domesticada (mascotas); bond: etapa del vínculo (grados, fase 5.2b)
  if (p.tameGrade) st.push(`se domestica: ${p.tameGrade}`);
  if (p.temper && read >= 15) st.push(TEMPERS[p.temper] ?? p.temper);
  if (p.starving && read >= 20) st.push('hambriento');
  if (p.hungry) st.push('con hambre');
  if (p.drunk) st.push(p.drunk >= 2 ? 'mareado' : 'ebrio'); // cerveza (supervivencia, fase 5)
  // Mascotas, fase 4: sexo, cría, equipo y jinete.
  if (p.sex) st.push(p.sex === 'h' ? 'hembra' : 'macho');
  if (p.young) st.push('cría');
  if (p.saddle) st.push('ensillada');
  if (p.bags) st.push('con alforjas');
  if (p.ridden) st.push('montada');
  if (p.hitched) st.push(`enganchada a un ${p.hitched}`); // vehículos, fase 2
  if (p.dragged) st.push('arrastrado'); // fase 4
  if (p.mount) st.push(`montado en ${p.mount.name}`);
  if (p.carry) st.push(`lleva ${catalog[p.carry]?.name ?? p.carry}`); // traer (mascotas, fase 3)
  if (p.tired) st.push(p.tired === 2 ? 'exhausto' : 'fatigado');
  if (p.work) st.push('trabajando');
  if (p.hook) st.push('pescando');
  if (p.ghost) st.push('fantasma');
  return `${p.name}${p.kind === 'player' ? ' (jugador)' : ''}${st.length ? ` (${st.join(', ')})` : ''}`;
}

// Lo que se hace en un tile (oficios y si se pisa). dmg: etapa de daño si es algo construido (estructuras, fase 2).
const DAMAGE = ['', 'dañada', 'muy dañada', 'crítica'];
function tileText(t, dmg = 0) {
  const out = [dmg ? `${t.name} (${DAMAGE[dmg]}; /estado para ver cuánto)` : t.name];
  if (t.work) out.push(`se puede ${t.work.verb}${t.work.tool ? ` con ${t.work.tool}` : ' (c)'}`);
  if (t.fish) out.push('se pesca (caña empuñada + f, o Enter)');
  if (t.drink) out.push('agua dulce: se bebe (Enter)');
  if (!t.walkable) out.push('no se pisa');
  return out.join(', ');
}

// camera (tecla X): el mapa se dibuja centrado en el cursor (`center()`, lo lee render() de client.js) para recorrerlo.
export function lookView(ctx, { camera = false } = {}) {
  // La lista se pide al día en cada tecla y render (las criaturas se mueven). Tab fija al elegido (`sel`, su Net.id) y el
  // cursor lo sigue mientras se mueve; mover el cursor a mano lo suelta.
  const list = () => { const me = ctx.me(); return VIEWS[view].of(ctx).sort((a, b) => dist(me, a) - dist(me, b)); };
  const cur = { x: ctx.me().x, y: ctx.me().y };
  let sel = null, anchor = null; // anchor: la esquina fija del área (Shift + dirección)
  const area = () => anchor && { x0: Math.min(anchor.x, cur.x), y0: Math.min(anchor.y, cur.y), x1: Math.max(anchor.x, cur.x), y1: Math.max(anchor.y, cur.y) };
  const follow = () => {
    const p = sel !== null && list().find((q) => q.id === sel);
    if (p) [cur.x, cur.y] = [p.x, p.y];
    else sel = null; // ya no se ve
  };

  const describe = (x, y) => {
    if (!ctx.known(x, y)) return 'no conoces ese lugar';
    const t = ctx.tile(x, y);
    const parts = [t ? tileText(t, ctx.seen(x, y) ? ctx.damage?.(x, y) : 0) : '¿?'];
    const crop = ctx.crop?.(x, y); // agricultura: lo sembrado en el surco
    if (crop) parts.push(crop);
    const pit = ctx.pit?.(x, y); // guaridas, G3a: un foso que conoces
    if (pit) parts.push(pit);
    const lock = ctx.lock?.(x, y); // cerrajería
    if (lock) parts.push(lock);
    const pr = ctx.print?.(x, y); // grados, fase 5.2c: huellas leídas con E (como el modo aventura de DF)
    if (pr) parts.push(printText(pr));
    if (!ctx.seen(x, y)) return `${parts[0]} (de memoria)`;
    const me = ctx.me();
    if (x === me.x && y === me.y) parts.unshift('tú');
    for (const p of ctx.things()) if (p.x === x && p.y === y) parts.push(entText(p, ctx.catalog(), ctx.read?.()));
    return parts.join(' · ');
  };

  return {
    side: true,
    onKey(e) {
      if (e.key === 'Escape' && anchor) return void (anchor = null); // primero suelta el área; el segundo Esc cierra
      if (e.key === 'Escape') return 'close';
      if (e.key === (camera ? 'X' : 'x')) { // la misma tecla otra vez: ir hasta el cursor (sobre ti, solo cierra)
        follow();
        const me = ctx.me();
        if ((cur.x !== me.x || cur.y !== me.y) && ctx.known(cur.x, cur.y)) ctx.go?.(cur.x, cur.y);
        return 'close';
      }
      follow();
      const sd = shiftDir(e);
      if (sd) { // área: el ancla queda donde estaba el cursor y el cursor estira el rectángulo
        sel = null;
        anchor ??= { x: cur.x, y: cur.y };
        const nx = cur.x + sd[0], ny = cur.y + sd[1];
        if (Math.abs(nx - anchor.x) < AREA_SIDE) cur.x = nx;
        if (Math.abs(ny - anchor.y) < AREA_SIDE) cur.y = ny;
        return;
      }
      if (e.key === '/') { // otra vista: la siguiente que tenga algo (todo siempre vale)
        sel = null;
        anchor = null;
        do view = (view + 1) % VIEWS.length; while (view && !VIEWS[view].of(ctx).length);
        return;
      }
      if (e.key === 'Enter') { const a = area(); return void (a ? ctx.areaAct(a.x0, a.y0, a.x1, a.y1) : ctx.act(cur.x, cur.y)); }
      if (e.key === 'a' || e.key === 'p') return ctx.strike?.(e.key, cur.x, cur.y) ? 'close' : undefined; // issue #8: atacar / autodisparo ahí
      if (e.key.length === 1 && !anchor && ctx.hot?.(e.key, cur.x, cur.y)) return 'close'; // la tecla de una acción (o, G, c, g…): la hace ahí
      const l = list();
      if ((e.key === 'Tab' || e.key === ' ') && l.length) {
        anchor = null;
        const i = l.findIndex((p) => p.id === sel);
        const next = l[(i + (e.shiftKey ? l.length - 1 : 1) + (i < 0 && e.shiftKey ? 1 : 0)) % l.length];
        sel = next.id;
        ctx.pick?.(sel); // issue #8: queda como objetivo del ataque automático (si se lo puede atacar)
        [cur.x, cur.y] = [next.x, next.y];
        return;
      }
      const d = dirOf(e);
      if (d) {
        sel = null;
        anchor = null;
        [cur.x, cur.y] = [cur.x + d[0], cur.y + d[1]];
      }
    },
    marks: () => {
      follow();
      const m = new Map(), a = area();
      if (a) for (let y = a.y0; y <= a.y1; y++) for (let x = a.x0; x <= a.x1; x++) m.set(`${x},${y}`, 'look-area');
      m.set(`${cur.x},${cur.y}`, 'look-cur');
      return m;
    },
    center: camera ? () => (follow(), cur) : undefined,
    hint: () => `Mirar (${cur.x},${cur.y}): ${describe(cur.x, cur.y)} — Enter: acciones · Shift + dirección: elegir un área · Tab/Espacio: siguiente · /: cambiar la vista · hjkl yubn / flechas / numpad: mover · ${camera ? 'X' : 'x'}: ir ahí · Esc: salir`,
    render() {
      const me = ctx.me();
      const rows = list().map((p) => {
        const here = p.x === cur.x && p.y === cur.y;
        const glyph = `<span style="color:${esc(p.color)}">${esc(p.glyph)}</span>`;
        const line = `${glyph} ${esc(p.tile ? tileText(p.tile) : entText(p, ctx.catalog(), ctx.read?.()))} — ${dist(me, p)} m ${towards(me, p)}`; // recursos: el tile
        return `<div class="${here ? 'look-sel' : ''}">${p.id === sel ? '>' : ' '} ${line}</div>`;
      });
      // Arriba, lo que hay en la casilla del cursor (antes iba en la barra de abajo).
      const a = area(), w = a && a.x1 - a.x0 + 1, h = a && a.y1 - a.y0 + 1;
      const here = a ? `<div class="look-here">Área ${w}×${h} (${w * h} casillas) — Enter: qué hacer en el área · Esc: soltarla</div>`
        : `<div class="look-here">Mirar (${cur.x},${cur.y}): ${esc(describe(cur.x, cur.y))}</div>`;
      const k = camera ? 'X' : 'x', help = `<div class="menu-help">${k}: ir hasta el cursor<br>Shift + dirección: elegir un área<br>/: cambiar la vista (${VIEWS.map((v) => v.name).join(', ')})</div>`; // las teclas que no se ven
      const v = VIEWS[view].name, title = `A la vista — ${v} (/: cambiar)`;
      return `${here}<div class="menu-title">${title}</div>${rows.join('') || `<div class="menu-empty">Nada a la vista${view ? ` en ${v}` : ''}.</div>`}${help}`;
    },
  };
}
