// Caza (fauna, fase 5): despiece de cadáveres (Supervivencia; antes el oficio Cazador) y comida de campamento. Datos puros.
// BUTCHER[tamaño]: ms = duración del despiece con rango 0 (dnd.workMs), dc = CD de d20 + Supervivencia, lb = peso del
// cadáver, hide/bone = piel y hueso que da (la carne sale de `meat` de cada especie en creatures.js; los peces dan
// `meatItem` (pescado) y sus propios hide/bone, 0).
// Si el despiece falla: la mitad de la carne y nada de piel.
export const BUTCHER = {
  diminuto: { ms: 3000, dc: 8, lb: 2, hide: 1, bone: 0 },
  pequeño: { ms: 6000, dc: 10, lb: 20, hide: 1, bone: 1 },
  mediano: { ms: 15000, dc: 12, lb: 120, hide: 2, bone: 2 },
  grande: { ms: 30000, dc: 15, lb: 600, hide: 4, bone: 4 },
  enorme: { ms: 60000, dc: 18, lb: 3000, hide: 8, bone: 8 }, // G4d3: el cocodrilo gigante (se arrastra, no se carga)
};
// Lo que da despiezar un cadáver de la especie `c` (ficha de creatures.js): carne (o su `meatItem`), piel, hueso y plumas;
// al fallar, la mitad de la carne y nada de piel. Lo usan el despiece de los jugadores y el cazador NPC (vida de los NPC, fase 4).
// Grados, fase 4.5 (#56): la piel según la especie y su grado (lo que no está aquí da `piel`, novato). La piel de maestro
// queda para los monstruos (decisión del usuario). Salvar la piel pide superar su CD (`total` = d20 + Supervivencia); la carne
// sigue la CD del tamaño (`ok`). El cazador NPC despieza sin tirada (total por defecto).
export const HIDES = {
  jabali: 'piel_gruesa', lobo: 'piel_gruesa', hiena: 'piel_gruesa', bisonte: 'piel_gruesa', caballo: 'piel_gruesa', camello: 'piel_gruesa',
  oso: 'piel_oso', oso_polar: 'piel_oso', leon: 'piel_depredador', cocodrilo: 'piel_depredador', cocodrilo_gigante: 'piel_depredador',
};
export const HIDE_DC = { piel: 0, piel_gruesa: 17, piel_depredador: 22, piel_oso: 22 }; // la de oso se curte de maestro (5.3b)
export const hideOf = (kind) => HIDES[kind] ?? 'piel';
export function butcherYields(c, ok = true, total = Infinity, kind = c.kind) {
  const b = BUTCHER[c.size], hide = hideOf(kind);
  return { [c.meatItem ?? 'carne']: ok ? c.meat : Math.floor(c.meat / 2), [hide]: ok && total >= HIDE_DC[hide] ? (c.hide ?? b.hide) : 0, hueso: c.bone ?? b.bone, pluma: c.feathers ?? 0,
    ...(ok ? c.yields : {}) }; // yields: lo propio de la especie (el caviar del esturión; grados, fase 5.2b), solo si sale bien
}
export const CORPSE_ROT_MIN = 20; // un cadáver se pudre a los 20 min
export const CORPSE_FOOD = 70;    // hambre que quita a una criatura comerse un cadáver entero

// Campamento: descansando junto a la fogata (o una cama), con hambre o con sed se come y se bebe solo lo que se lleve
// (campSystem de systems.js). Sin hambre ni sed (rules/needs.js) el descanso cura más rápido (REST_MULT × comodidad); con hambre o sed no cura.
// Orden de preferencia: la primera que se lleve (lo asado antes que lo crudo, que puede contagiar la fiebre). Lo que
// alimenta y lo que quita la sed es `food`/`water` de cada objeto (items.js). (Supervivencia, fase 1: antes era stats.fedUntil.)
export const MEALS = ['carne_asada', 'pescado_asado', 'huevo_asado', 'pan', 'arroz_cocido', 'odre_de_leche', 'balde_de_leche', 'nabo', 'miel', 'carne', 'pescado', 'huevo'];
export const DRINKS = ['odre_de_agua', 'balde_de_agua', 'odre_de_leche', 'balde_de_leche']; // fase 7: de a un trago; la cerveza no (emborracha)
