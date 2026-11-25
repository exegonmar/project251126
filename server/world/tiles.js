// Catálogo de tiles. La clave es el id de 1 carácter que se guarda en el mapa.
// Se envía tal cual al cliente para renderizar.
export const TILES = {
  w: { name: 'océano',   glyph: '~', color: '#36f', walkable: false },
  l: { name: 'lago',     glyph: '~', color: '#4af', walkable: false },
  r: { name: 'río',      glyph: '~', color: '#5dd', walkable: false },
  v: { name: 'vado',     glyph: ':', color: '#9df', walkable: true },
  x: { name: 'cañada',   glyph: '.', color: '#a74', walkable: true },
  m: { name: 'montaña',  glyph: '^', color: '#888', walkable: false },
  s: { name: 'arena',    glyph: '.', color: '#cb4', walkable: true },
  c: { name: 'cactus',   glyph: 'Y', color: '#3a3', walkable: false },
  n: { name: 'nieve',    glyph: '.', color: '#eee', walkable: true },
  o: { name: 'roca',     glyph: 'O', color: '#aaa', walkable: false },
  g: { name: 'hierba',   glyph: '"', color: '#2a2', walkable: true },
  t: { name: 'árbol',    glyph: 'T', color: '#161', walkable: false },
  p: { name: 'pasto',    glyph: ',', color: '#7d4', walkable: true },
  f: { name: 'flores',   glyph: '*', color: '#d4d', walkable: true },
};
