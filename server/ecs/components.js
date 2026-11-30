// Componentes bitECS 0.4 (Structure of Arrays). Los arrays pueden guardar objetos (stats, items).
export const Position = { x: [], y: [] };
export const Player = { userId: [], name: [] };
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
export const Creature = { kind: [], target: [], nextWander: [] }; // target: eid o -1
export const AttackIntent = { target: [] };
export const Dying = { nextBleed: [], stable: [] }; // PG ≤ 0: no se mueve ni ataca
export const Ghost = {};                            // muerto: sin Collider, no interactúa
export const Pile = { items: [] };                  // objetos en el suelo: [{id, base, qty}]
export const Sneaking = { nextCheck: [] };          // modo sigilo (tecla s): mitad de velocidad, intenta ocultarse
export const Running = {};                          // corriendo (tecla R): ×4 velocidad, sin atacar, desprevenido
export const Hidden = {};                           // oculto: solo lo ven quienes lo detectaron (world.spotted)
export const Working = { x: [], y: [], until: [] }; // trabajando el tile (x, y) (tecla c) hasta `until` (ms)
export const Resting = {};                          // descansando junto a una fogata (tecla z): cura más rápido
