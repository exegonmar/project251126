// Componentes bitECS 0.4 (Structure of Arrays). Los arrays pueden guardar objetos (stats, items).
export const Position = { x: [], y: [] };
export const Player = { userId: [], name: [] };
export const MoveIntent = { dx: [], dy: [] };
export const Collider = {}; // tag: bloquea el paso (y ocupa world.occupancy)

// Id de red único y creciente: el cliente identifica entidades por él (los eid se reciclan).
export const Net = { id: [] };
// Cómo se ve: glifo, color y nombre (jugadores, criaturas, montones).
export const Look = { glyph: [], color: [], name: [] };
// Combatiente (jugador o criatura). stats: objeto de server/rules/dnd.js.
// nextMove/nextAttack: ms (Date.now()) desde los que puede volver a moverse/atacar.
// lastFight: último ataque hecho o recibido (para la curación fuera de combate).
export const Actor = { stats: [], nextMove: [], nextAttack: [], lastFight: [], lastRegen: [] };
export const Inventory = { items: [] }; // jugadores: [{id, base, equipped}]
export const CombatMode = {};           // tag: el jugador ataca al chocar (tecla !)
export const Creature = { kind: [], target: [], nextWander: [] }; // target: eid o -1
export const AttackIntent = { target: [] };
export const Dying = { nextBleed: [], stable: [] }; // PG ≤ 0: no se mueve ni ataca
export const Ghost = {};                            // muerto: sin Collider, no interactúa
export const Pile = { items: [] };                  // objetos en el suelo: [{id, base}]
