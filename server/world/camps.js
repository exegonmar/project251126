// Campamentos de monstruos (G3b3, #82; pedido del usuario: «no todos empalizados; algunos con pasillito en la entrada; más o
// menos fortificados según la zona»). Cuatro planos de 20×11 (mismo tamaño: inLairRect, placeLairs y lairPits no cambian), con
// los mismos puntos (c centinela ×2, G guerrero ×4, H hondero/arquero ×2, J jefe, X cofre, F fogón, B bestia ×2). Cuál usa cada
// campamento lo dice `fort` (0–3), que generate.js (placeLairs) calcula al ubicarlo: más cerca de la ciudad, más fortificado,
// con algo de azar. Sin `fort` (mundos de antes de G3b3): 1, la empalizada de siempre. Leyenda en world/lairs.js (CAMP_LEGEND,
// CAMP_MARKS): # empalizada   . suelo del bioma   ^ saco de dormir   ' ' transparente (queda el terreno).
export const CAMP_W = 20, CAMP_H = 11;
export const CAMP_FORTS = [
  // 0, abierto: sin empalizada, un claro con los sacos y el fogón; los centinelas en el borde
  [
    '                    ',
    '   ....^.....^...   ',
    '  .G............G.  ',
    ' ......H....H...... ',
    ' .^......F.......^. ',
    ' .................. ',
    ' ..G.....^......G.. ',
    '  .......JX.......  ',
    '   ^............^   ',
    '    ...B.....B...   ',
    '     c..........c   ',
  ],
  // 1, empalizada: el campamento de siempre (G1)
  [
    '####################',
    '#..................#',
    '#..G.^....^...^.G..#',
    '#..................#',
    '#..H....F.......H..#',
    '#..................#',
    '#..G.....^......G..#',
    '#..................#',
    '#..^....JX.....^...#',
    '#......B....B......#',
    '########c..c########',
  ],
  // 2, pasillo: empalizada cuya entrada es un pasillo (embudo) con los centinelas adentro
  [
    '####################',
    '#..G.^....^...^.G..#',
    '#..................#',
    '#..H....F.......H..#',
    '#..^.....JX.....^..#',
    '#..G.....^......G..#',
    '#.......B..B.......#',
    '########....########',
    '       #c..c#       ',
    '       #....#       ',
    '       #....#       ',
  ],
  // 3, doble: empalizada y un cerco interior alrededor del jefe y el cofre
  [
    '####################',
    '#..G.^....^...^.G..#',
    '#..................#',
    '#..H...F........H..#',
    '#.....#######......#',
    '#..G..#.JX..#...G..#',
    '#..^..#.....#...^..#',
    '#.....###.###......#',
    '#..................#',
    '#......B....B......#',
    '########c..c########',
  ],
];
// El plano del campamento l (lo llama planOf de world/lairs.js, con caché por lugar y `fort`).
export const campPlan = (l) => CAMP_FORTS[Math.max(0, Math.min(3, l.fort ?? 1))];
