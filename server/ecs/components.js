// Componentes bitECS 0.4 (Structure of Arrays). Los arrays pueden guardar objetos (stats, items).
export const Position = { x: [], y: [] };
// userId = cuenta (rol, silencio, dueño de construcciones); charId = personaje (ficha, inventario, posición en la DB).
export const Player = { userId: [], charId: [], name: [], role: [] }; // role: jugador | mod | admin (commands.js)
export const MoveIntent = { queue: [] }; // pasos pendientes [[dx, dy], …] (1, o 2 corriendo)
export const Collider = {}; // tag: bloquea el paso (y ocupa world.occupancy)

// Id de red único y creciente: el cliente identifica entidades por él (los eid se reciclan).
export const Net = { id: [] };
// Cómo se ve: glifo, color y nombre (jugadores, criaturas, montones).
export const Look = { glyph: [], color: [], name: [] };
// Combatiente (jugador o criatura). stats: objeto de server/rules/dnd.js.
// nextMove/nextAttack: ms (Date.now()) desde los que puede volver a moverse/atacar.
// lastFight: último ataque hecho o recibido (para la curación fuera de combate). lastMove: último paso.
// breath: asaltos corridos que todavía cansan; nextBreath: próximo asalto de runSystem; windedUntil: sin aliento hasta.
export const Actor = {
  stats: [], nextMove: [], nextAttack: [], lastFight: [], lastRegen: [], lastMove: [],
  breath: [], nextBreath: [], windedUntil: [],
};
export const Inventory = { items: [] }; // jugadores: [{id, base, equipped, qty}]
export const CombatMode = {};           // tag: el jugador ataca al chocar (tecla !)
// Criaturas (IA en aiSystem): target = eid o -1; state = regla de BEHAVIOR que decidió (huir, cazar…); mood = lo que
// ve el cliente (''/alerta/hostil/huye); hunger 0–100; home = su sitio (territorio y deambular); lastHit/lastHitBy =
// último ataque recibido; warnedAt = cuándo avisó (gruñido) al intruso target; nextThink = próxima decisión (ms).
export const Creature = {
  kind: [], target: [], nextWander: [], state: [], mood: [], hunger: [], homeX: [], homeY: [],
  lastHit: [], lastHitBy: [], warnedAt: [], nextThink: [], lastThink: [],
  awayFrom: [], // desde cuándo no hay jugadores a DESPAWN_R (faunaSystem); 0 = hay alguno cerca
  areaX: [], areaY: [], // chunk de la ecología del que salió (faunaSystem); −1 = sin área (/spawn)
  chargedAt: [], // último paso dado corriendo (abalanzarse)
};
export const AttackIntent = { target: [] };
export const Dying = { nextBleed: [], stable: [] }; // PG ≤ 0: no se mueve ni ataca
export const Ghost = {};                            // muerto: sin Collider, no interactúa
export const Pile = { items: [] };                  // objetos en el suelo: [{id, base, qty}]
export const Sneaking = { nextCheck: [] };          // modo sigilo (tecla s): mitad de velocidad, intenta ocultarse
export const Running = {};                          // corriendo (tecla R): ×4 velocidad, sin atacar, desprevenido
export const Hidden = {};                           // oculto: solo lo ven quienes lo detectaron (world.spotted)
// Trabajando el tile (x, y) (tecla c) hasta `until` (ms); search: inspeccionándolo (tecla e); recipe: fabricando esa receta
// (tecla C; x, y = la estación, la casilla donde se coloca o la propia).
export const Working = { x: [], y: [], until: [], search: [], recipe: [] };
// Fauna, fase 4 (rasgos): derribado hasta `until`; agarrado por `by` (próximo daño y escape, ms); bajo el agua
// con `air` asaltos de aire, `extra` asaltos ahogándose y el próximo asalto en `next`.
export const Prone = { until: [] };
export const Grappled = { by: [], nextCrush: [], nextEscape: [] };
export const Underwater = { air: [], extra: [], next: [] };
export const Resting = {};                          // descansando junto a una fogata (tecla z): cura más rápido
// Pesca (fase 2, tecla p): anzuelo en (x, y) con la carnada `bait` (clave de objeto) desde `since` (ms); `fish` = eid del
// pez que viene al anzuelo o −1 (world.hooks: pez → pescador); `next` = próxima búsqueda de pez; `lured` = desde cuándo viene.
// Enredado por una red (pesca, fase 3): no se mueve; al intentarlo, una vez por asalto (nextEscape), prueba soltarse.
export const Entangled = { nextEscape: [] };
export const Fishing = { x: [], y: [], bait: [], since: [], fish: [], next: [], lured: [] };
