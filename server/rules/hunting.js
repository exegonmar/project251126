// Caza (fauna, fase 5): despiece de cadáveres (oficio Cazador) y comida de campamento. Datos puros.
// BUTCHER[tamaño]: ms = duración del despiece con rango 0 (dnd.workMs), dc = CD de d20 + Cazador, lb = peso del
// cadáver, hide/bone = piel y hueso que da (la carne sale de `meat` de cada especie en creatures.js; los peces dan
// `meatItem` (pescado) y sus propios hide/bone, 0).
// Si el despiece falla: la mitad de la carne y nada de piel.
export const BUTCHER = {
  diminuto: { ms: 3000, dc: 8, lb: 2, hide: 1, bone: 0 },
  pequeño: { ms: 6000, dc: 10, lb: 20, hide: 1, bone: 1 },
  mediano: { ms: 15000, dc: 12, lb: 120, hide: 2, bone: 2 },
  grande: { ms: 30000, dc: 15, lb: 600, hide: 4, bone: 4 },
};
// Lo que da despiezar un cadáver de la especie `c` (ficha de creatures.js): carne (o su `meatItem`), piel, hueso y plumas;
// al fallar, la mitad de la carne y nada de piel. Lo usan el despiece de los jugadores y el cazador NPC (vida de los NPC, fase 4).
export function butcherYields(c, ok = true) {
  const b = BUTCHER[c.size];
  return { [c.meatItem ?? 'carne']: ok ? c.meat : Math.floor(c.meat / 2), piel: ok ? (c.hide ?? b.hide) : 0, hueso: c.bone ?? b.bone, pluma: c.feathers ?? 0 };
}
export const CORPSE_ROT_MIN = 20; // un cadáver se pudre a los 20 min
export const CORPSE_FOOD = 70;    // hambre que quita a una criatura comerse un cadáver entero

// Comida de campamento: descansando junto a la fogata se come sola una ración cada tanto (game.js, camp). Mientras
// dura (stats.fedUntil), el descanso cura a ritmo de campamento (REST_MULT); sin comida, al ritmo normal.
// Orden de preferencia: la primera que se lleve. raw = puede contagiar la fiebre (Fortaleza, TRAITS.fiebre).
// También se come a mano desde el inventario (acción comer): suma su `ms` a lo que quede, hasta FED_MAX.
export const FED_MAX = 15 * 60_000; // comer de más no alimenta para siempre: como mucho 15 min de comida por delante
export const MEALS = [
  { base: 'carne_asada', ms: 5 * 60_000 },
  { base: 'pescado_asado', ms: 4 * 60_000 },
  { base: 'carne', ms: 2 * 60_000, raw: true },
  { base: 'pescado', ms: 2 * 60_000, raw: true },
  // Mascotas, fase 4: huevos y leche (el odre vacío vuelve al beberla: `empty` en items.js).
  { base: 'huevo_asado', ms: 3 * 60_000 },
  { base: 'odre_de_leche', ms: 3 * 60_000 },
  { base: 'huevo', ms: 1 * 60_000, raw: true },
];
