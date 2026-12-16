// Lo que comparten `npm run generate`, su modo `visual` y el visor: máscara de ríos y resumen objetivo vs. obtenido.
import { ZONE } from '../server/world/generate.js';

// Máscara de zonas que cruza un río (muestreando las polilíneas cada 4 m): 1 = río.
export function riverMask(w) {
  const mw = w.width / ZONE, mh = w.height / ZONE;
  const rivers = new Uint8Array(mw * mh);
  for (const p of w.features.rivers) {
    for (let k = 0; k + 3 < p.length; k += 3) {
      const steps = Math.max(1, Math.ceil(Math.hypot(p[k + 3] - p[k], p[k + 4] - p[k + 1]) / 4));
      for (let s = 0; s <= steps; s++) {
        const zx = Math.floor((p[k] + (p[k + 3] - p[k]) * s / steps) / ZONE);
        const zy = Math.floor((p[k + 1] + (p[k + 4] - p[k + 1]) * s / steps) / ZONE);
        if (zx >= 0 && zy >= 0 && zx < mw && zy < mh) rivers[zy * mw + zx] = 1;
      }
    }
  }
  return rivers;
}

// Resumen sobre el mapa macro: { summary: texto de una línea, rows: [[rasgo, objetivo, obtenido, '% de']] }.
export function report(world) {
  const p = world.params;
  const count = {};
  for (const b of world.macro) { const c = String.fromCharCode(b); count[c] = (count[c] ?? 0) + 1; }
  const total = world.macro.length;
  const sum = (ids) => [...ids].reduce((a, c) => a + (count[c] ?? 0), 0);
  const land = total - sum('OLMNX') || 1;
  const shareSum = p.cold + p.swamp + p.desert + p.forest + p.grassland || 1;

  let riverArea = 0;
  for (const pts of world.features.rivers) {
    for (let k = 0; k + 3 < pts.length; k += 3) {
      riverArea += Math.hypot(pts[k + 3] - pts[k], pts[k + 4] - pts[k + 1]) * (pts[k + 2] + pts[k + 5]) / 2;
    }
  }

  const rows = [
    ['océano', p.ocean, 100 * sum('O') / total, 'total'],
    ['lagos', p.lakes, 100 * sum('L') / total, 'total'],
    ['montañas (+ pasos)', p.mountains, 100 * sum('MNX') / total, 'total'],
    ['ríos (aprox.)', p.rivers, 100 * riverArea / (world.width * world.height), 'total'],
    ['frío (glaciar G + tundra U)', 100 * p.cold / shareSum, 100 * sum('GU') / land, 'tierra'],
    ['pantano', 100 * p.swamp / shareSum, 100 * sum('W') / land, 'tierra'],
    ['desierto', 100 * p.desert / shareSum, 100 * sum('D') / land, 'tierra'],
    ['bosque (taiga T + templado F)', 100 * p.forest / shareSum, 100 * sum('TF') / land, 'tierra'],
    ['pradera (sabana S + pasto P)', 100 * p.grassland / shareSum, 100 * sum('SP') / land, 'tierra'],
  ];
  const f = world.features;
  const summary = `Mapa macro ${world.width / ZONE}x${world.height / ZONE} (celdas de ${ZONE} m), ` +
    `${f.rivers.length} ríos, ${f.fords.length / 3} vados, ${f.volcanoes.length / 3} volcanes, ` +
    `ciudad ${f.town ? `en (${f.town.x},${f.town.y})` : 'NO CABE (sin tierra llana libre)'}, ` +
    `${f.hermits.length} ermitas (${f.hermits.map((h) => `${h.x},${h.y}`).join(' · ')}), ` +
    `${f.lairs?.length ?? 0} guaridas de monstruos (${[1, 2, 3, 4].map((t) => `tanda ${t}: ${(f.lairs ?? []).filter((l) => l.tier === t).length}`).join(' · ')})`;
  return { summary, rows };
}
