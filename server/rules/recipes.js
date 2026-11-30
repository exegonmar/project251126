// Recetas de fabricación (tecla C). Datos puros: los resuelve `craft` en server/ecs/systems.js.
// Una receta nueva = una fila. Campos:
//   name    nombre en el menú          skill  habilidad que tira y entrena (d20 + habilidad contra dc)
//   needs   {objeto: cantidad} que se gasta al salir bien
//   lose    {objeto: cantidad} que se pierde al fallar (si no, fallar no cuesta nada)
//   item    objeto que se obtiene (al inventario, o a los pies si está lleno)
//   place   id de tile que se coloca en una casilla vecina (pide dirección)
//   on      tiles sobre los que se puede colocar (sin nadie encima); sin `on`, una casilla transitable, libre y sin objetos
//   fire    hace falta una fogata encendida a REST_R casillas o menos (cocinar)
import { TRAP_WATERS } from './fishing.js';

export const RECIPES = {
  pedernal: { name: 'Pedernal', skill: 'supervivencia', dc: 10, needs: { piedra: 2 }, lose: { piedra: 1 }, item: 'pedernal' },
  fogata:   { name: 'Fogata', skill: 'supervivencia', dc: 12, needs: { tronco: 3, pedernal: 1 }, place: 'F' },
  avivar:   { name: 'Avivar una fogata (o la ceniza)', skill: 'supervivencia', dc: 5, needs: { tronco: 1 }, place: 'F', on: ['F', 'e'] },
  asar:     { name: 'Asar carne', skill: 'supervivencia', dc: 5, needs: { carne: 1 }, lose: { carne: 1 }, item: 'carne_asada', fire: true },
  // Pesca (fase 2): la fibra sale de cortar juncos con cuchillo (tecla c).
  cana:     { name: 'Caña de pescar', skill: 'supervivencia', dc: 10, needs: { tronco: 1, fibra: 2 }, lose: { fibra: 1 }, item: 'cana_de_pescar' },
  asar_pescado: { name: 'Asar pescado', skill: 'supervivencia', dc: 5, needs: { pescado: 1 }, lose: { pescado: 1 }, item: 'pescado_asado', fire: true },
  // Pesca, fase 3: trampas. Se fabrican (Supervivencia) y se tienden en el agua vecina (Pesca, place + on).
  nasa:     { name: 'Nasa', skill: 'supervivencia', dc: 12, needs: { tronco: 2, fibra: 2 }, lose: { fibra: 1 }, item: 'nasa' },
  red:      { name: 'Red', skill: 'supervivencia', dc: 14, needs: { fibra: 6 }, lose: { fibra: 2 }, item: 'red' },
  tender_nasa: { name: 'Tender una nasa', skill: 'pescador', dc: 5, needs: { nasa: 1 }, place: 'N', on: TRAP_WATERS },
  tender_red:  { name: 'Tender la red', skill: 'pescador', dc: 5, needs: { red: 1 }, place: 'H', on: TRAP_WATERS },
};

export const FIRE_MS = 30 * 60_000; // lo que arde una fogata (avivarla la renueva)
export const REST_R = 2;            // casillas hasta la fogata para poder descansar
export const REST_MULT = 6;         // descansando junto al fuego, la curación natural es 6 veces más frecuente
