// Clases genéricas de D&D 3.5 (Unearthed Arcana): Guerrero, Experto y Lanzador.
// Multiclase libre y sin penalizador de XP. La clase de cada nivel nuevo se elige sola según la
// actividad del jugador (ver levelUp en dnd.js). Datos puros: sin ECS ni red.

export const SAVES = { fort: 'Fortaleza', ref: 'Reflejos', vol: 'Voluntad' };

// Salvación base de n niveles de una clase: buena = 2 + n/2, pobre = n/3 (redondeo hacia abajo).
export const saveBase = (good, n) => (good ? 2 + Math.floor(n / 2) : Math.floor(n / 3));

export const CLASSES = {
  guerrero: {
    name: 'Guerrero',
    activity: 'combate',
    hd: 10,
    bab: (n) => n,                          // completo
    goodSaves: ['fort'],                    // 1 buena (el jugador la elige; por ahora fija)
    skills: 2,                              // + Int por nivel (×4 en el primer nivel)
    classSkills: 6,                         // cualquier 6 + Oficio (Craft)
    weapons: ['sencilla', 'marcial'],
    armor: ['ligera', 'media'],
    shields: true,                          // sin pavés
    feat: (n) => n === 1 || n % 2 === 0,    // dotes extra en 1, 2 y niveles pares
  },
  experto: {
    name: 'Experto',
    activity: 'habilidades',
    hd: 6,
    bab: (n) => Math.floor((n * 3) / 4),    // ¾
    goodSaves: ['ref', 'vol'],              // 2 buenas
    skills: 6,
    classSkills: 12,                        // cualquier 12 + Oficio y Profesión
    weapons: ['sencilla'],                  // + 1 arma marcial a elegir (pendiente)
    armor: ['ligera'],
    shields: false,
    feat: (n) => n === 1 || n === 2 || n % 4 === 0,
  },
  lanzador: {
    name: 'Lanzador',
    activity: 'magia',
    hd: 4,
    bab: (n) => Math.floor(n / 2),          // ½
    goodSaves: ['vol'],                     // 1 buena
    skills: 2,
    classSkills: 4,                         // cualquier 4 + Oficio, Conocimiento y Profesión
    weapons: [],                            // 1 arma sencilla a elegir (pendiente)
    armor: [],
    shields: false,
    feat: (n) => n === 1 || n % 5 === 0,
    spells: 'como hechicero; arcano (Int o Car) o divino (Sab)',
  },
};
