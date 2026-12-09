// Tabla única de direcciones: vi-keys de DCSS + flechas + numpad. La usan el mapa y los menús.
export const DIRS = {
  h: [-1, 0], j: [0, 1], k: [0, -1], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowRight: [1, 0],
  Numpad4: [-1, 0], Numpad2: [0, 1], Numpad8: [0, -1], Numpad6: [1, 0],
  Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1],
};

// Dirección de una tecla (vi y flechas por e.key, numpad por e.code), o undefined.
export const dirOf = (e) => DIRS[e.key] ?? DIRS[e.code];

// Shift + dirección (mirar: elegir un área). Shift+hjkl yubn llega en mayúsculas; flechas y numpad, por key/code.
export const shiftDir = (e) => (e.shiftKey ? DIRS[e.key.length === 1 ? e.key.toLowerCase() : e.key] ?? DIRS[e.code] : undefined);

// En los menús las letras eligen objetos, así que las vi-keys navegan solo con Ctrl (Ctrl+j / Ctrl+k);
// flechas y numpad navegan siempre.
export function menuDir(e) {
  if (e.key.startsWith('Arrow') || e.code.startsWith('Numpad') || e.ctrlKey) return dirOf(e);
  return undefined;
}

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
