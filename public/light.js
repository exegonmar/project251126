// Día y noche (fase 1): luz y sombras del mapa. Solo visual, en el cliente: lo que se VE de noche (entidades) lo decide el
// servidor. ESM puro, sin estado de juego: render() de client.js le pasa lo que necesita.
//
// Rendimiento (análisis de la hoja de ruta): el mapa es un <pre> con un <span> por tramo del mismo color. Teñir cada
// casilla rompería los tramos (hasta miles de spans por frame), así que la luz se CUANTIZA en pocos niveles (LEVELS) y
// el color teñido se cachea (`shade`). Las fuentes de luz son un FOV pequeño cada una (computeFov, los muros la cortan) y
// las sombras unas pocas casillas por tile alto: todo es O(casillas de la vista).
import { computeFov } from './fov.js';

export const LEVELS = [0.25, 0.4, 0.55, 0.75, 1];
export const MAX_LIGHT = 8; // radio máximo de una fuente (para buscar fuentes fuera de la vista que alumbran dentro)
export const quant = (f) => LEVELS.reduce((a, b) => (Math.abs(b - f) < Math.abs(a - f) ? b : a));

const cache = new Map();
const MOON = [136, 170, 255]; // tinte de la luna sobre lo oscuro
const FIRE = [255, 170, 90];  // tinte de la luz del fuego
const hex = (c) => {
  const s = c.slice(1);
  const n = s.length === 3 ? [...s].map((d) => parseInt(d + d, 16)) : [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
  return n.some(Number.isNaN) ? null : n;
};
// Color `c` (#rgb o #rrggbb) con luz f (0–1, ya cuantizada). warm: alumbrado por fuego (algo anaranjado).
export function shade(c, f, warm = false) {
  if (!c || (f >= 1 && !warm)) return c;
  const key = `${c}|${f}|${warm ? 1 : 0}`;
  let out = cache.get(key);
  if (out !== undefined) return out;
  const rgb = hex(c);
  if (!rgb) out = c;
  else {
    const tint = warm ? FIRE : MOON, mix = warm ? 0.2 : 0.15 * (1 - f);
    out = `#${rgb.map((v, i) => Math.round(Math.min(255, v * f * (1 - mix) + tint[i] * mix * (warm ? f : 1))).toString(16).padStart(2, '0')).join('')}`;
  }
  cache.set(key, out);
  return out;
}

// Luz de las fuentes: Map clave (y*worldW + x) → {f, warm}. sources = [{x, y, r, fire}] (tiles con `light`, entidades con
// `light`). Dentro de r−1 alumbra entero; en el borde, a medias. El fuego titila: su borde cambia con la fase.
export function lightMap(sources, isOpaque, worldW, ph) {
  const out = new Map();
  for (const s of sources) {
    const r = s.fire && ((s.x * 7 + s.y * 13 + ph) % 3 === 0) ? s.r - 1 : s.r;
    if (r <= 0) continue;
    computeFov(s.x, s.y, r, isOpaque, (x, y) => {
      const d = Math.max(Math.abs(x - s.x), Math.abs(y - s.y));
      const f = d < r ? 1 : 0.55, k = y * worldW + x, cur = out.get(k);
      if (!cur || f > cur.f) out.set(k, { f, warm: !!s.fire });
    });
  }
  return out;
}

// Sombras (de día): el sol sale por el este y se pone por el oeste, así que de mañana la sombra cae hacia el oeste y de
// tarde hacia el este; larga al amanecer y al atardecer, casi nada al mediodía. Devuelve [dx, largo].
export function sunShadow(h) {
  const dx = h < 12 ? -1 : 1;
  const len = h < 8 || h >= 18 ? 3 : h < 10 || h >= 16 ? 2 : h < 11 || h >= 13 ? 1 : 0;
  return [dx, len];
}

// Fantasmas: el plano etéreo. Penumbra propia (GHOST_AMB, de día y de noche) y los altares alumbran como un farol (ALTAR_GLOW).
// ghostly(c) pasa un color a la gama fría: su luminancia sobre una rampa oscuro → azul cobalto → cian; lo verdoso va hacia
// el verde azulado. Nada cálido sale de aquí. Cacheado como `shade` (los tramos de <span> se mantienen).
export const GHOST_AMB = 0.55;
export const ALTAR_GLOW = 6;
const ghostCache = new Map();
const COBALT = [20, 50, 170], CYAN = [130, 235, 255], TEAL = [60, 200, 170];
export function ghostly(c) {
  if (!c) return c;
  let out = ghostCache.get(c);
  if (out !== undefined) return out;
  const rgb = hex(c);
  if (!rgb) out = c;
  else {
    const [r, g, b] = rgb, l = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    const green = g > r && g > b ? Math.min(1, (g - Math.max(r, b)) / 80) : 0; // cuán verdoso era
    const hi = CYAN.map((v, i) => v + (TEAL[i] - v) * green);
    const mix = l < 0.5 ? COBALT.map((v) => v * (l / 0.5)) : COBALT.map((v, i) => v + (hi[i] - v) * ((l - 0.5) / 0.5));
    out = `#${mix.map((v) => Math.round(Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
  }
  ghostCache.set(c, out);
  return out;
}
