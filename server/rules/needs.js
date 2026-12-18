// Hambre y sed del jugador (hoja de ruta de supervivencia y agricultura, fase 1; decisiones del usuario). Datos y funciones
// puras. stats.hunger y stats.thirst van de 0 (saciado) a 100; solo suben con el personaje en el mundo, vivo y fuera de la
// cárcel (needsSystem en systems.js). Lo que quita cada comida o bebida: `food`/`water` de ITEMS (items.js).
// Etapas: 0 bien; ≥ HUNGRY con hambre / con sed (no se cura solo, el descanso no cura y se cansa el doble);
// ≥ STARVING famélico / deshidratado: además, cada CHECK_MS una tirada de Constitución como en el Manual del Jugador 3.5
// ("Hambre y sed", DMG: CD 10 + 1 por cada tirada anterior; Aguante +4); si falla pierde 1 de Con (daño temporal de
// característica, se recupera como el del veneno). Con la Con a 0, muere.
import { DAY_MS } from './time.js';

export const HUNGRY = 50;
export const STARVING = 80;
export const NEED_MAX = 100;
// Ritmo (decisión del usuario: 2 comidas y 4 tragos por día de juego): de 0 a HUNGRY en ½ día (hambre) y en ¼ (sed).
export const RATE = { hunger: HUNGRY / (DAY_MS / 2), thirst: HUNGRY / (DAY_MS / 4) }; // por ms
// Granja silvestre, fase 1 (decisión del usuario): famélico tira Con al mismo ritmo que deshidratado (llegar tarda el doble).
export const CHECK_MS = { hunger: DAY_MS / 24, thirst: DAY_MS / 24 }; // tirada de Con cada 5 min reales
export const NEED_TICK = 5000;   // cada cuánto suben (needsSystem)
export const SATED = 5;          // por debajo, comer o beber no hace falta ("no tienes hambre")
export const NEEDS = ['hunger', 'thirst'];

// 0 bien, 1 con hambre/sed, 2 famélico/deshidratado.
export const needState = (v) => ((v ?? 0) >= STARVING ? 2 : (v ?? 0) >= HUNGRY ? 1 : 0);
// ¿Pasa hambre o sed? (no se cura solo, el descanso no cura y se cansa el doble)
export const needy = (s) => needState(s.hunger) >= 1 || needState(s.thirst) >= 1;
// Cocina y cerveza (supervivencia, fases 5 y 7): cada trago de cerveza o hidromiel pide Fortaleza contra BEER_DC + BEER_STEP por cada uno bebido en las
// últimas BEER_WINDOW (sin contar esta). Si falla: ebrio (−2 Des, Sab e Int, +2 Voluntad) por DRUNK_MS; fallar de nuevo ebrio:
// mareado (además no corre y −2 al ataque). Cada fallo renueva DRUNK_MS.
export const BEER_DC = 10, BEER_STEP = 2, BEER_WINDOW = DAY_MS / 2, DRUNK_MS = DAY_MS / 4;
export const BREW_MS = 2 * DAY_MS; // lo que fermenta el barril (tile `<`) hasta volver a `}` con la bebida
// Fase 7 (Cervecería): el dueño de un barril con agua la hace fermentar en `kind` gastando 1 `needs` cada BREW_PER tragos (la
// cerveza, cebada; el hidromiel, miel). Tirada de Cervecería contra la CD de su grado; si falla, pierde 1 `needs` y el agua queda.
// Grados, fase 5.1: `grade` da la CD (GRADE_DC de dnd.js, que la lee brewCheck: dnd.js importa este módulo) y `per` multiplica los
// ingredientes (la cerveza fuerte pide el doble de cebada). El líquido de cada una está en LIQUIDS (items.js).
// G4d1 (#101): `needs` = {ingrediente: n} (n × `per` cada BREW_PER tragos); los venenos piden varios: ranas, hierbas y pescado
// (decisión del usuario: «quizás luego modificamos esto»), y el grado da la categoría como en las bebidas.
const POISON_NEEDS = { rana: 1, hierbas: 1, pescado: 1 };
export const BREWS = {
  cerveza: { needs: { cebada: 1 }, grade: 'novato', per: 1 },
  hidromiel: { needs: { miel: 1 }, grade: 'aprendiz', per: 1 },
  cerveza_fuerte: { needs: { cebada: 1 }, grade: 'experto', per: 2 },
  aguardiente: { needs: { trigo: 1 }, grade: 'maestro', per: 3 },
  veneno: { needs: POISON_NEEDS, grade: 'novato', per: 1 },
  veneno_fuerte: { needs: POISON_NEEDS, grade: 'aprendiz', per: 1 },
  veneno_muy_fuerte: { needs: POISON_NEEDS, grade: 'experto', per: 2 },
  veneno_mortal: { needs: POISON_NEEDS, grade: 'maestro', per: 3 },
  // #120 (decisión del usuario): glándula + bichos (`gusano` = el grupo: cualquier carnada de tierra) + agua; el ettercap pide el doble.
  veneno_de_arana: { needs: { glandula_de_arana: 1, gusano: 2 }, grade: 'aprendiz', per: 1 },
  veneno_de_arana_grande: { needs: { glandula_de_arana_grande: 1, gusano: 2 }, grade: 'experto', per: 1 },
  veneno_de_ettercap: { needs: { glandula_de_ettercap: 1, gusano: 1 }, grade: 'maestro', per: 2 },
  antidoto: { needs: { hierbas: 1, miel: 1 }, grade: 'aprendiz', per: 1 }, // pedido del usuario: hierbas, miel y agua
};
export const BREW_PER = 8;
export const NEED_FATIGUE = 2;   // multiplicador del cansancio con hambre o sed
