// Ecología por área (fauna, fase 3): cuántos animales de cada especie hay en cada chunk de 64 m y cómo cambian
// con el tiempo. Datos y funciones puras; el estado y la DB los lleva server/ecology.js.
// - Capacidad (K): cada zona de 16 m reparte ZONE_ANIMALS animales según los pesos de FAUNA de su bioma, y aparte
//   ZONE_CRITTERS critters según CRITTERS y ZONE_FISH peces según FISH (cupos propios: no le quitan sitio a la fauna).
// - Presas y omnívoros crecen de forma logística; los depredadores comen presas (EAT por hora) y tienden a
//   K × comida disponible; todas migran despacio desde las áreas vecinas (las nunca visitadas cuentan intactas).
import { FAUNA, CRITTERS, FISH } from './fauna.js';
import { CREATURES } from './creatures.js';

export const ZONE_ANIMALS = 1.25; // animales que admite una zona de 16 m (un chunk entero de bosque: ~20)
export const ZONE_CRITTERS = 2;   // critters que admite una zona de 16 m, aparte (un chunk de pantano: ~32)
export const ZONE_FISH = 3;       // peces que admite una zona de 16 m, aparte (un chunk de lago: ~48)
export const R_PREY = 1.1;        // crecimiento por hora de los herbívoros (del 10 % a la mitad de K en ~2 h)
export const R_OMNI = 0.5;        // omnívoros y carroñeros sin presas (jabalí, oso pardo, rata)
export const EAT = 0.3;           // animales que come un depredador por hora
export const R_PRED = 0.3;        // a qué ritmo un depredador se acerca a lo que su comida permite
export const MIGRATE = 0.1;       // por hora, hacia la fracción media de las vecinas
export const STEP_H = 0.1;        // paso de integración (horas)

// Depredador: carnívoro, o carroñero que también caza (hiena). El resto crece solo.
export const isPredator = (kind) => {
  const c = CREATURES[kind];
  return c.diet === 'carnivoro' || (c.diet === 'carronero' && c.prey.length > 0);
};
export const role = (kind) => (isPredator(kind) ? 'depredador' : CREATURES[kind].diet === 'herbivoro' ? 'presa' : 'omnívoro');

// Capacidad {especie: K} de un área a partir de los biomas de sus zonas (códigos de B; los sin fauna no suman).
export function capacity(biomes) {
  const K = {};
  for (const [table, per] of [[FAUNA, ZONE_ANIMALS], [CRITTERS, ZONE_CRITTERS], [FISH, ZONE_FISH]]) {
    for (const b of biomes) {
      const rows = table[b];
      if (!rows) continue;
      const total = rows.reduce((t, r) => t + r.weight, 0);
      for (const r of rows) K[r.kind] = (K[r.kind] ?? 0) + (per * r.weight) / total;
    }
  }
  return K;
}

// Avanza `hours` horas la población n ({especie: cantidad}, se modifica) de un área con capacidad K.
// near = {especie: fracción n/K media de las áreas vecinas que la tienen} (sin vecinas que la tengan: no migra).
export function advance(n, K, hours, near) {
  const kinds = Object.keys(K);
  const steps = Math.min(2000, Math.max(1, Math.ceil(hours / STEP_H))), dt = hours / steps;
  for (let s = 0; s < steps; s++) {
    const eaten = {};
    for (const k of kinds) {
      if (!isPredator(k)) continue;
      const prey = CREATURES[k].prey.filter((p) => K[p] > 0);
      const avail = prey.reduce((t, p) => t + n[p], 0), cap = prey.reduce((t, p) => t + K[p], 0);
      // Sin presas modeladas en el área (oso polar en el glaciar) come lo que no simulamos: no pasa hambre.
      const food = cap ? Math.min(1, avail / cap) : 1;
      for (const p of prey) if (avail > 0) eaten[p] = (eaten[p] ?? 0) + (EAT * n[k] * dt * n[p]) / avail;
      n[k] += R_PRED * (K[k] * food - n[k]) * dt;
    }
    for (const k of kinds) {
      if (!isPredator(k)) {
        const r = CREATURES[k].diet === 'herbivoro' ? R_PREY : R_OMNI;
        n[k] += r * n[k] * (1 - n[k] / K[k]) * dt;
      }
      n[k] -= eaten[k] ?? 0;
      if (near[k] !== undefined) n[k] += MIGRATE * (near[k] * K[k] - n[k]) * dt;
      n[k] = Math.max(0, Math.min(K[k], n[k]));
    }
  }
}
