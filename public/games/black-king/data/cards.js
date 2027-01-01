// cards.js: the captchalogue cards on the battlefield (sim/sylladex.js). The items themselves, their names, and what heals
// (`use.heal`, a share of her health) are the Switch game's (switch/map/sylladex/items.js), and so are the rules of her
// sylladex: 18 slots in a ring under an XOR gate, and two hands.
export const CARDS = {
  reach: 1.8,          // m from her to a card she can take
  wait: 0.5,           // s before a card that has just fallen can be taken
  start: 3, perWave: 2,   // cards that come down at the first wave, and at each later one
  most: 10,            // none come down while this many lie about
  near: 6, far: 17,    // m from the middle: where they come down
  fall: 13,            // m up: where they come from
  gravity: 11, flutter: 5,   // m/s^2, and the fastest one falls, m/s
  hold: 0.35,          // s the button is held to put the card in her hand back into the sylladex
  buffer: 0.3,         // s a press waits for her to be free
  after: { thrown: 0.4, eaten: 0.66, stored: 0.3 },   // s until her weapon is back in the hand the card has left. An attack brings it at once
  speed: 27, drop: 5,  // of a thrown card: m/s, and its gravity
  damage: 12, knock: 3,
  // A jam: every card in the slots flies out at once, and hits like this.
  burst: { damage: 18, knock: 7, speed: 10, up: 5.5, gravity: 17 },
};

// What an item does when it is thrown. damage: instead of CARDS.damage. once: it is gone after. confuse: s the enemy reels.
// blast: it explodes.
export const THROWN = {
  brassKnuckles: { damage: 34, knock: 9 },
  chessKnight: { damage: 24, knock: 6 },
  puzzleCube: { damage: 18 },
  spareBomb: { damage: 0, blast: { radius: 4, damage: 90 }, once: true },
  sprayPaint: { damage: 6, confuse: 3.5, once: true },
  glowStick: { damage: 6, confuse: 2 },
  sparkPlug: { damage: 16, confuse: 1.5 },
  rubberDuck: { damage: 1, knock: 14 }
};

// What comes down from the sky, or out of a broken statue. An item listed twice comes twice as often.
export const FALLING = [
  'coldPizza', 'energyBar', 'herbalTea', 'spareBomb', 'spareBomb', 'yoyo', 'rubberDuck', 'glowStick', 'chessKnight',
  'chessKnight', 'puzzleCube', 'sparkPlug', 'bottleCap', 'looseChange', 'sprayPaint'
];
