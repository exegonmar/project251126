// Nombres de la gente (vida de los NPC, fase 2). Datos puros. El Manual del Jugador 3.5 trae nombres de ejemplo por raza, pero
// no están en el SRD (contenido abierto): esta tabla es propia, en ese estilo (humanos de fantasía medieval, sonido castellano).
// Agregar nombres = sumarlos a la lista; cambiar el orden cambia el nombre de los NPC ya conocidos (se recalculan al aparecer).
export const NAMES = {
  m: ['Borin', 'Aldo', 'Bruno', 'Ciro', 'Darío', 'Elio', 'Fabián', 'Gaspar', 'Hugo', 'Íñigo', 'Jaime', 'Lope', 'Mauro', 'Nuño',
    'Odón', 'Pelayo', 'Ramiro', 'Sancho', 'Tello', 'Vasco', 'Bermudo', 'Fruela', 'Gonzalo', 'Martín', 'Rodrigo', 'Teobaldo',
    'Anselmo', 'Benito', 'Cosme', 'Dámaso', 'Esteban', 'Fermín', 'Gil', 'Hernán', 'Isidro', 'Julián', 'Leandro', 'Mateo',
    'Orencio', 'Ordoño'],
  h: ['Ilda', 'Alba', 'Brunilda', 'Carmela', 'Dulce', 'Elvira', 'Gisela', 'Hortensia', 'Inés', 'Jimena', 'Leonor', 'Mencía',
    'Nuria', 'Oria', 'Petra', 'Quiteria', 'Rosalía', 'Sancha', 'Teresa', 'Urraca', 'Adosinda', 'Berta', 'Constanza', 'Estefanía',
    'Flora', 'Godina', 'Lucía', 'Marina', 'Olalla', 'Paloma', 'Sol', 'Toda', 'Violante', 'Aldonza', 'Blanca', 'Catalina',
    'Eulalia', 'Felisa', 'Gontrodo', 'Mayor'],
};

// Vida de los NPC, fase 4: nombres del perro del cazador.
export const DOG_NAMES = ['Canelo', 'Tizón', 'Lucero', 'Moro', 'Sultán', 'Brisa', 'Chispa', 'Duque', 'Leal', 'Centella', 'Trueno', 'Linda'];

// Hash de texto (djb2): el mismo `seed` da siempre la misma persona.
const hash = (s) => [...s].reduce((h, ch) => ((h * 33) ^ ch.charCodeAt(0)) >>> 0, 5381);

// Persona para `seed` (p. ej. el puesto de un NPC y cuántas veces murió): {sex: 'm' | 'h', name}.
export function personFor(seed) {
  const h = hash(seed), sex = h % 2 ? 'h' : 'm', list = NAMES[sex];
  return { sex, name: list[Math.floor(h / 2) % list.length] };
}

export const dogFor = (seed) => DOG_NAMES[hash(seed) % DOG_NAMES.length];

// Nombre que un jugador le da a su mascota: 1-20 letras (con tildes y ñ) y espacios sueltos, o null si no vale.
export function cleanName(text) {
  const name = String(text ?? '').trim().replace(/\s+/g, ' ');
  return /^[\p{L} ]{1,20}$/u.test(name) ? name : null;
}
