// field.js: what stands on the battlefield, and when. Metres, seconds. The floor is a chessboard at y 0, and everything
// here rises from it. Used by sim/ground.js (the heights), sim/field.js (what moves and breaks) and render/skaia/arena.js.
//
// The middle (OPEN m round the centre) stays flat, and so does the strip along the walls, where she walks up them.
export const OPEN = 21;

// Hills: smooth mounds with a flat top. top: radius of the flat part. foot: radius where it meets the floor. high: m.
// up: the waves it stands in, as [first, last] pairs. In the break before a wave the hills that belong to it rise and the
// others sink, so the board is never the same for long. Without waves (test scenes) those of wave 1 stand.
// Keep high under 0.4 x (foot - top): anything steeper looks like a wall she runs through. Feet must not overlap.
export const HILLS = [
  { x: 31, z: -27, top: 5, foot: 16, high: 3.4, up: [[1, 5], [9, 12]] },
  { x: -35, z: -20, top: 4, foot: 14, high: 2.8, up: [[1, 3], [6, 12]] },
  { x: -27, z: 33, top: 6, foot: 18, high: 4.2, up: [[1, 8], [11, 12]] },
  { x: 38, z: 27, top: 4, foot: 15, high: 3, up: [[2, 6], [8, 12]] },
  { x: -3, z: -47, top: 7, foot: 15, high: 2.4, up: [[4, 9], [12, 12]] },
  { x: 7, z: 47, top: 4, foot: 14, high: 3.2, up: [[5, 12]] },
  { x: -50, z: 7, top: 2, foot: 11, high: 2.6, up: [[7, 12]] },
  { x: 52.5, z: 0, top: 2, foot: 8.5, high: 2, up: [[3, 7], [10, 12]] }
];
export const HILL_TIME = 4;   // s a hill takes to rise or sink. Shorter than the break between waves

// Launch pads: gold spirographs that throw whoever runs onto them into the air. up: m/s. wait: s before one works again.
export const PADS = {
  radius: 1.5, up: 17, wait: 1.2,
  at: [{ x: 24, z: 6 }, { x: -24, z: -2 }, { x: 4, z: 27 }, { x: 10, z: -28 }]
};

// Statues: giant chess pieces of cracked marble. They stop shots and bodies, so they are cover, until something heavy
// (a rook's charge, a rocket, a heavy blow) breaks them. r, h: m. hp: what they take. A broken one is back `back` waves later.
// crash: what a body thrown into one at this speed (m/s) or more does to it.
export const STATUES = {
  hp: 60, back: 3, crash: { speed: 6, damage: 25 },
  kinds: { pawn: { r: 1.15, h: 3.6 }, rook: { r: 1.4, h: 4.6 }, bishop: { r: 1.25, h: 5.4 }, knight: { r: 1.35, h: 4.8 } },
  at: [
    { kind: 'rook', dark: true, x: 25, z: -9 }, { kind: 'pawn', dark: false, x: 17, z: 19 },
    { kind: 'bishop', dark: false, x: -21, z: 14 }, { kind: 'knight', dark: true, x: -15, z: -24 },
    { kind: 'pawn', dark: true, x: 49, z: -14 }, { kind: 'rook', dark: false, x: -46, z: 46 },
    { kind: 'knight', dark: false, x: 46, z: 47 }, { kind: 'bishop', dark: true, x: -47, z: -45 }
  ]
};
