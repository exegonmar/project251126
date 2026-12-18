import { DAY_MS } from './time.js';
// Carga (D&D 3.5, por Fuerza) y agotamiento (stats.fatigue 0–100). Datos y funciones puras.
// Ver sprints/ROADMAP -  Sistema de Profesiones y Supervivencia.md (§7–9) y el README ("Carga y agotamiento").

// Carga pesada máxima (lb) para Fue 1–29 (Manual del Jugador 3.5); por encima, ×4 cada +10.
const HEAVY_LOAD = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 115, 130, 150, 175, 200, 230, 260, 300, 350,
  400, 460, 520, 600, 700, 800, 920, 1040, 1200, 1400];
const heavyMax = (fue) => (fue <= 0 ? 0 : fue < HEAVY_LOAD.length ? HEAVY_LOAD[fue] : 4 * heavyMax(fue - 10));

// Límites de carga con la Fue base (no la reducida por el agotamiento: el cansancio no sobrecarga de golpe).
export function limits(fue) {
  const heavy = heavyMax(fue);
  return { light: Math.floor(heavy / 3), medium: Math.floor((2 * heavy) / 3), heavy };
}

// Efectos de cada carga (como una armadura: Des máx., penalizador de habilidades, velocidad, multiplicador
// al correr). No se suman a los de la armadura: se usa el peor de los dos.
export const LOADS = [
  { name: 'ligera' },
  { name: 'media', maxDex: 3, penalty: -3, speed: 20, run: 4 },
  { name: 'pesada', maxDex: 1, penalty: -6, speed: 20, run: 3 },
  { name: 'sobrecarga', maxDex: 0, penalty: -6, speed: 5, run: 1 }, // no debería pasar: recoger lo rechaza
];

// Carga (índice de LOADS) de llevar `lb` libras.
export function loadOf(s, lb) {
  const l = limits(s.ab.fue);
  return lb <= l.light ? 0 : lb <= l.medium ? 1 : lb <= l.heavy ? 2 : 3;
}

// Agotamiento: lo que suma cada esfuerzo y lo que se recupera. Ajustar aquí el balance.
export const FATIGUE = {
  workSecs: 3,       // +1 por cada 3 s de trabajo terminado (talar, picar, inspeccionar)
  demolishSecs: 2,   // +1 por cada 2 s demoliendo (estructuras: cansa más que cualquier oficio)
  catch: 0.5,        // +0,5 por intento de atrapar un critter (chocando contra él)
  survey: 0.2,
  sense: 0.2,        // fantasmas: sentir el altar más cercano (E)
  talk: 0.05,        // vida de los NPC, fase 5: por hablar con la gente de la ciudad (Hablar)       // +0,2 por leer la zona (tecla X)
  fuel: 0.2,         // día y noche, fase 3: cargar una lámpara
  kindle: 0.1,       // encender una luz con el pedernal
  pick: 0.3,         // cerrajería, fase 2: cada intento de forzar una cerradura con ganzúa
  relock: 0.05,      // fase 2: trancar con la llave una cerradura forzada
  disarm: 0.3,       // guaridas, G3a: cada intento de desarmar un foso
  climbOut: 0.3,     // G3a: cada intento de trepar para salir de un foso
  cover: 0.3,        // G3a: tapar tu propio foso
  lock: 0.3,         // cerrajería, fase 1: poner o cambiar una cerradura (duplicar una llave cansa por su duración, como fabricar)
  hang: 0.2,         // fase 4: colocar o descolgar una luz
  tame: 0.5,         // +0,5 por intento de alimentar/domesticar un animal (mascotas)
  order: 0.1,        // +0,1 por orden dada a una mascota
  herd: 0.3,         // +0,3 por asalto arreando con rebaño cerca
  ride: 0.1,         // a la montura: +0,1 por paso con jinete (+1 por asalto si galopa: run)
  produce: 0.3,      // +0,3 por ordeñar, esquilar o desplumar
  trade: 0.1,        // +0,1 por compra a un vendedor (ciudad, fase 3)
  treat: 0.5,
  sow: 0.3,          // agricultura (supervivencia, fase 3): sembrar, regar (un odre) y cosechar
  water: 0.3,
  reap: 0.8,        // +0,5 por aplicar un remedio de hierbas (supervivencia, fase 2)
  coat: 0.3,         // G4d1: untar un arma, munición o comida con veneno (cuidado, no mucho esfuerzo)
  brew: 0.8,         // cervecería (supervivencia, fase 7): preparar el barril (como cosechar); echar y sacar líquido cansa como beber
  drink: 0.05,       // +0,05 por beber o llenar odres en el agua (supervivencia, fase 1)
  shout: 0.2,        // +0,2 por pedir auxilio a gritos (ciudad, fase 4)
  drag: 0.5,         // +0,5 por tirón arrastrando a un animal enlazado
  grab: 0.1,         // +0,1 por agarrar o soltar un vehículo (empujarlo cansa por paso según su carga: carry)
  cut: 0.3,          // G4c (#124): cortar la red, la telaraña o el capullo que envuelve a otro
  wrap: 0.3,         // G4c (#110): al que se debate dentro del capullo, por intento de salir (además de lo que entrena)
  hitch: 0.3,        // +0,3 por intento de enganchar un animal a un vehículo (vehículos, fase 2)
  pull: [0.02, 0.05, 0.15], // al animal que tira de un vehículo, por paso, según lo cargado (pullTier de vehicles.js)
  fishSecs: 10,      // +1 por cada 10 s con el anzuelo en el agua (pescar es tranquilo)
  attack: 1,         // +1 por ataque hecho
  defend: 0.5,       // +0,5 por ataque recibido (impacte o no): defenderse también cansa
  run: 1,            // +1 por asalto corriendo
  swim: 0.5,         // +0,5 por paso nadando (o intentándolo)
  climb: 0.3,        // +0,3 por intento de trepar (árbol, muro, cerca; dotes D3: «toda acción cansa»; Trepador incansable lo quita)
  row: 0.05,         // embarcaciones: +0,05 por paso remando (o intentándolo) y por subir a bordo
  carry: [0, 0.05, 0.15, 0.5], // por paso, según la carga
  explore: 0.02,     // +0,02 por paso autoexplorando (tecla O), además de la carga
  rest: 0.25,        // −0,25 por segundo descansando (z); ×(1 + comodidad): junto al fuego −0,5 (comfort en systems.js)
  idle: 1 / 60,      // −1 por minuto quieto, fuera de combate y con carga ligera; también ×(1 + comodidad)
  idleMs: 5000,      // "quieto" = sin moverse durante esto
  creatureRest: 1,   // criaturas: −1 por segundo descansando (¼ deambulando), fuera de combate
  npcWork: 50 / (DAY_MS / 1000), // vida de los NPC: por segundo atendiendo o patrullando (la jornada: fatigado en ~1 día de juego)
};
export const FATIGUED = 50;
export const EXHAUSTED = 90;
export const FATIGUE_PENALTY = [0, 2, 6]; // a Fue y Des: descansado, fatigado, exhausto

// 0 descansado, 1 fatigado, 2 exhausto.
export const fatigueState = (s) => ((s.fatigue ?? 0) >= EXHAUSTED ? 2 : (s.fatigue ?? 0) >= FATIGUED ? 1 : 0);
export const FATIGUE_NAMES = ['descansado', 'fatigado', 'exhausto'];
// Factor de la Constitución sobre lo que cansa: +2 de Con = ×0,8; −1 = ×1,1 (nunca menos de la mitad).
export const conFactor = (conMod) => Math.max(0.5, 1 - 0.1 * conMod);
