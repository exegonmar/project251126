// Reglas de D&D 3.5 adaptadas a tiempo real. Funciones puras sobre objetos de datos (sin ECS ni red).
//
// Personaje (se guarda como JSON en users.stats):
// { race, ab: {fue,des,con,int,sab,car}, practice: {…}, used: {…}, classes: {guerrero: n, …},
//   hdHp, hp, xp, activity: {clase: xp}, feats, skillPoints, ghost }
// hdHp = suma de los dados de golpe tirados (sin Con): los PG máximos se recalculan si cambia la Con.
//
// Criatura (no se guarda): { kind, hp, hpMax } + su entrada de CREATURES.
import { CLASSES, saveBase } from './classes.js';
import { UNARMED } from './items.js';
import { titleOf } from './titles.js';

export const ROUND_MS = 1500;          // 1 asalto en tiempo real (D&D: 6 s). Base de ataques y velocidades.
export const REGEN_MS = 60_000;        // curación natural: +nivel PG cada REGEN_MS sin combatir
export const CALM_MS = 10_000;         // sin atacar ni ser atacado durante esto = fuera de combate
export const MAX_LEVEL = 20;
export const PRACTICE_CAP = 20;        // la práctica no sube una característica por encima de esto
export const practiceNeed = (score) => 10 * score; // puntos de práctica para +1
const BASE_SPEED = 30;                 // pies (humano)

export const ABILITIES = ['fue', 'des', 'con', 'int', 'sab', 'car'];
export const ABILITY_NAMES = { fue: 'Fuerza', des: 'Destreza', con: 'Constitución', int: 'Inteligencia', sab: 'Sabiduría', car: 'Carisma' };

// ---------- Dados ----------
export const die = (n) => 1 + Math.floor(Math.random() * n);
export const d20 = () => die(20);
// 'NdM', 'NdM+K', 'NdM-K' o un número.
export function roll(expr) {
  const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(String(expr));
  if (!m) return Number(expr) || 0;
  let t = Number(m[3] ?? 0);
  for (let i = 0; i < Number(m[1]); i++) t += die(Number(m[2]));
  return t;
}
export const mod = (score) => Math.floor((score - 10) / 2);
export const signed = (n) => (n >= 0 ? `+${n}` : `${n}`);
const withBonus = (dice, b) => (b ? `${dice}${signed(b)}` : dice);
const roll4d6 = () => [die(6), die(6), die(6), die(6)].sort((a, b) => a - b).slice(1).reduce((a, b) => a + b, 0);

// ---------- Experiencia ----------
export const level = (s) => Object.values(s.classes).reduce((a, b) => a + b, 0);
export const xpForLevel = (n) => 500 * n * (n - 1); // XP total para llegar al nivel n (1000, 3000, 6000…)

// XP por derrotar algo de VD `cr` siendo de nivel `lvl` (aproximación de la tabla del DMG).
// Nivel ≤ 3: 300 × VD. Más alto: 300 × nivel × 2^((VD − nivel)/2). VD fraccionario: proporcional al VD 1.
export function xpForKill(lvl, cr) {
  const base = (c) => (lvl <= 3 ? 300 * c : 300 * lvl * 2 ** ((c - lvl) / 2));
  if (cr < 1) return Math.round(base(1) * cr);
  if (cr < lvl - 7) return 0;
  return Math.round(base(cr));
}

// ---------- Personaje ----------
export const hpMax = (s) => Math.max(level(s), s.hdHp + level(s) * mod(s.ab.con));
export const bab = (s) => Object.entries(s.classes).reduce((t, [c, n]) => t + CLASSES[c].bab(n), 0);

export function saves(s) {
  const base = (k) => Object.entries(s.classes).reduce((t, [c, n]) => t + saveBase(CLASSES[c].goodSaves.includes(k), n), 0);
  return { fort: base('fort') + mod(s.ab.con), ref: base('ref') + mod(s.ab.des), vol: base('vol') + mod(s.ab.sab) };
}

function proficiencies(s) {
  const p = { weapons: new Set(), armor: new Set(), shields: false };
  for (const c of Object.keys(s.classes)) {
    CLASSES[c].weapons.forEach((w) => p.weapons.add(w));
    CLASSES[c].armor.forEach((a) => p.armor.add(a));
    p.shields ||= CLASSES[c].shields;
  }
  return p;
}

// Humano nivel 1: 4d6 descartando el menor en orden, Guerrero 1 (PG máximos del dado),
// dote y 4 puntos de habilidad extra por ser humano.
export function newCharacter() {
  const ab = Object.fromEntries(ABILITIES.map((a) => [a, roll4d6()]));
  const zero = () => Object.fromEntries(ABILITIES.map((a) => [a, 0]));
  const g = CLASSES.guerrero;
  const s = {
    race: 'humano', ab, practice: zero(), used: zero(), classes: { guerrero: 1 },
    hdHp: g.hd, hp: 0, xp: 0, activity: {},
    feats: 1 + (g.feat(1) ? 1 : 0),
    skillPoints: Math.max(1, g.skills + mod(ab.int)) * 4 + 4,
    ghost: false,
  };
  s.hp = hpMax(s);
  return s;
}

// Cambia una característica conservando el daño recibido (la Con cambia los PG máximos).
export function setAbility(s, a, value) {
  const before = hpMax(s);
  s.ab[a] = value;
  s.hp += hpMax(s) - before;
}

// Sube un nivel. La clase es la de la actividad que más XP dio desde el último nivel (por ahora
// solo existe el combate → Guerrero). Devuelve {cls, level, hpGain, abilityUp}.
export function levelUp(s) {
  let cls = 'guerrero', best = -1;
  for (const [c, xp] of Object.entries(s.activity)) if (xp > best) [cls, best] = [c, xp];
  const C = CLASSES[cls];
  const before = hpMax(s);
  s.classes[cls] = (s.classes[cls] ?? 0) + 1;
  s.hdHp += die(C.hd);
  const lvl = level(s);
  s.skillPoints += Math.max(1, C.skills + mod(s.ab.int)) + 1; // +1 humano
  if (C.feat(s.classes[cls])) s.feats++;
  if (lvl % 3 === 0) s.feats++;                               // dote general cada 3 niveles
  let abilityUp = null;
  if (lvl % 4 === 0) {                                        // +1 a la característica más usada
    abilityUp = ABILITIES.reduce((b, a) => (s.used[a] > s.used[b] ? a : b), 'fue');
    s.ab[abilityUp]++;
  }
  s.hp += hpMax(s) - before;
  s.activity = {};
  return { cls, level: lvl, hpGain: hpMax(s) - before, abilityUp };
}

// Suma XP de una actividad (clase) y sube los niveles que correspondan. Devuelve la lista de subidas.
export function gainXp(s, xp, cls = 'guerrero') {
  s.xp += xp;
  s.activity[cls] = (s.activity[cls] ?? 0) + xp;
  const ups = [];
  while (level(s) < MAX_LEVEL && s.xp >= xpForLevel(level(s) + 1)) ups.push(levelUp(s));
  return ups;
}

// Práctica: +1 punto en la característica; si llena la barra sube +1. Devuelve el nuevo valor o null.
export function practice(s, a) {
  s.used[a]++;
  if (s.ab[a] >= PRACTICE_CAP) return null;
  if (++s.practice[a] < practiceNeed(s.ab[a])) return null;
  s.practice[a] = 0;
  setAbility(s, a, s.ab[a] + 1);
  return s.ab[a];
}

// Perfil de combate de un personaje con su equipo ({weapon, armor, shield} del catálogo o null).
export function characterProfile(s, eq) {
  const w = eq.weapon ?? UNARMED, { armor, shield } = eq;
  const prof = proficiencies(s);
  const str = mod(s.ab.fue), dex = mod(s.ab.des);
  const dexAc = Math.min(dex, armor?.maxDex ?? Infinity, shield?.maxDex ?? Infinity);
  const ac = 10 + (armor?.ac ?? 0) + (shield?.ac ?? 0) + dexAc;
  // Sin competencia: −4 con el arma; el penalizador de armadura/escudo se aplica al ataque.
  let atk = bab(s) + str;
  if (!prof.weapons.has(w.prof)) atk -= 4;
  if (armor && !prof.armor.has(armor.weight)) atk += armor.penalty;
  if (shield && !prof.shields) atk += shield.penalty;
  const strDmg = w.hands === 2 && str > 0 ? Math.floor(str * 1.5) : str;
  return {
    ac, acParts: { armor: armor?.ac ?? 0, shield: shield?.ac ?? 0, dex: dexAc },
    atk, dmg: withBonus(w.dmg, strDmg), crit: w.crit, weapon: w.name, verb: null,
    init: dex, speed: armor && armor.weight !== 'ligera' ? armor.speed : BASE_SPEED,
  };
}

export function newCreature(kind, c) {
  const hp = Math.max(1, roll(c.hd));
  return { kind, hp, hpMax: hp };
}

export function creatureProfile(c) {
  const a = c.attacks[0];
  return { ac: c.ac.total, atk: a.bonus, dmg: a.dmg, crit: a.crit, weapon: a.name, verb: a.verb, init: c.init, speed: c.speed.land };
}

// Milisegundos por casilla: la velocidad D&D (pies por asalto, 5 pies = 1 casilla) escalada a ROUND_MS.
export const msPerTile = (speedFt) => ROUND_MS / (speedFt / 5);

// Datos de la hoja de personaje (tecla @). El cliente solo los muestra.
export function sheet(s, eq) {
  const p = characterProfile(s, eq), lvl = level(s);
  return {
    race: s.race, level: lvl, ghost: s.ghost, title: titleOf(s, lvl),
    // Niveles por perfil de crecimiento (tablas de clase genérica), mostrados por actividad: "combate 3".
    growth: Object.entries(s.classes).map(([c, n]) => ({ name: CLASSES[c].activity, level: n })),
    xp: s.xp, xpNext: lvl < MAX_LEVEL ? xpForLevel(lvl + 1) : null,
    hp: s.hp, hpMax: hpMax(s),
    ac: p.ac, acParts: p.acParts, atk: p.atk, bab: bab(s), dmg: p.dmg, crit: p.crit, weapon: p.weapon,
    init: p.init, speed: p.speed, saves: saves(s),
    abilities: ABILITIES.map((a) => ({
      key: a, name: ABILITY_NAMES[a], score: s.ab[a], mod: mod(s.ab[a]),
      practice: s.practice[a], need: s.ab[a] >= PRACTICE_CAP ? null : practiceNeed(s.ab[a]),
    })),
    feats: s.feats, skillPoints: s.skillPoints,
  };
}
