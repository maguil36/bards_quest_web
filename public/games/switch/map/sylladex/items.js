// items.js: the sylladex item catalogue. `use: { heal }` restores `heal` of the holder's max HP on the map (USE on a
// fetchable card). `juju` marks the JUJU tag. START_DECKS is each character's starting deck: `slots` (slot index, from
// 0 in reading order, to item token) and `hand` (tokens, at most HAND_SIZE). Isabela's deck is her PAIR_START_TOKENS
// (pairDeck.js), so her entry here is empty. Isabela's found items live in mapAlchemy.js (FOUND_ITEMS).

export const SYLLADEX_ITEMS = {
  // Starting items
  starChart: { name: 'Star Chart', description: 'Hand-drawn constellations. Two of them are wrong on purpose.' },
  moonRock: { name: 'Moon Rock', description: 'Heavier than it looks, and warm to the touch.' },
  telescope: { name: 'Telescope', description: 'A brass telescope with a cracked eyepiece. Still points at the stars.' },
  cometCandy: { name: 'Comet Candy', description: 'A sticky candy with a tail of sugar. Tastes like the sky.', use: { heal: 0.25 } },
  sprayPaint: { name: 'Spray Paint', description: 'A can with one colour left and a lot of opinions.' },
  brassKnuckles: { name: 'Brass Knuckles', description: 'Polished to a shine. Nobody asked for them to be polished.' },
  jawbreaker: { name: 'Jawbreaker', description: 'It takes a long time to finish, and you will.', use: { heal: 0.2 } },
  fuseSpool: { name: 'Fuse Spool', description: 'A spool of fuse. Long enough for a plan that is probably a bad one.' },
  ductTape: { name: 'Duct Tape', description: 'Fixes almost anything. Almost.' },
  matchbook: { name: 'Matchbook', description: 'Three matches left, and a phone number on the cover.' },
  spareBomb: { name: 'Spare Bomb', description: 'Probably a spare. Do not ask what it is spare for.' },
  hotSauce: { name: 'Hot Sauce', description: 'A small bottle with a large warning on the label.', use: { heal: 0.2 } },
  notebook: { name: 'Notebook', description: 'Half full of doodles and the other half full of doodles about the doodles.' },
  pencil: { name: 'Pencil', description: 'Sharpened to a point that could make a good argument.' },
  puzzleCube: { name: 'Puzzle Cube', description: 'Six colours, one solved face, and a lot of ideas about the rest.' },
  trailMix: { name: 'Trail Mix', description: 'Mostly the raisins. Somebody has to eat them.', use: { heal: 0.2 } },
  flashlight: { name: 'Flashlight', description: 'Batteries about two-thirds of the way to dead. Still lights the dark.' },
  sunglasses: { name: 'Sunglasses', description: 'Very cool. Very dark. You can barely see with them on.' },
  energyBar: { name: 'Energy Bar', description: 'Chocolate, oats and a flavour nobody has named yet.', use: { heal: 0.25 } },
  seedPacket: { name: 'Seed Packet', description: 'The picture on the front is a flower. The seeds inside are a mystery.' },
  pressedFlower: { name: 'Pressed Flower', description: 'Flat, dry and pretty. It has been in a book for a long time.' },
  herbalTea: { name: 'Herbal Tea', description: 'A tea bag that smells of chamomile and good intentions.', use: { heal: 0.3 } },
  pocketWatch: { name: 'Pocket Watch', description: 'It runs a few minutes fast. It always has.' },
  hourglass: { name: 'Hourglass', description: 'The sand runs the wrong way half the time.' },
  coughDrop: { name: 'Cough Drop', description: 'Cherry. Soothing, mostly.', use: { heal: 0.2 } },
  bentFork: { name: 'Bent Fork', description: 'Bent on purpose. Tyson says it is a tool now.' },
  sparkPlug: { name: 'Spark Plug', description: 'From something with an engine. The engine is not here.' },
  gumWrapper: { name: 'Gum Wrapper', description: 'Folded into a tiny crane. The gum is long gone.' },
  copperWire: { name: 'Copper Wire', description: 'A tangle of copper wire. It was a neat coil once.' },
  petTreat: { name: 'Pet Treat', description: 'A crunchy treat shaped like a bone. Her pet always knows where it is.' },
  handTrowel: { name: 'Hand Trowel', description: 'Small, sturdy and never quite clean.' },
  safetyPin: { name: 'Safety Pin', description: 'Holding a jacket together and a grudge in place.' },
  busTicket: { name: 'Bus Ticket', description: 'Punched twice. She was not going where it said.' },
  sidewalkChalk: { name: 'Sidewalk Chalk', description: 'Pink, worn down to a stub by one very large drawing.' },
  chessKnight: { name: 'Chess Knight', description: 'One knight from a set. It only ever moves in an L.' },
  eraser: { name: 'Eraser', description: 'Shaped like a cat. Most of the ears are gone.' },
  indexCards: { name: 'Index Cards', description: 'A stack of cards, every one numbered, none of them blank.' },
  magnifyingGlass: { name: 'Magnifying Glass', description: 'For reading the small print. There is always small print.' },
  headphones: { name: 'Headphones', description: 'One side works. He listens with that side.' },
  crumpledNote: { name: 'Crumpled Note', description: 'A note he never sent. He does not want to talk about it.' },
  looseChange: { name: 'Loose Change', description: 'Coins from three different places. None of them are here.' },
  keychain: { name: 'Keychain', description: 'A keychain with no keys on it. The keys are somewhere.' },

  // Found on the map
  coldPizza: { name: 'Cold Pizza', description: 'Last night\'s slice. Still good, somehow.', use: { heal: 0.3 } },
  glowStick: { name: 'Glow Stick', description: 'Snap it and it glows for hours, in a colour you did not choose.' },
  rubberDuck: { name: 'Rubber Duck', description: 'It squeaks. It has heard all your problems and says nothing.' },
  yoyo: { name: 'Yo-yo', description: 'It goes up, it comes down, and it always comes back to you.' },
  bottleCap: { name: 'Bottle Cap', description: 'Rusty on one side. A collector would call it a rare find.' },
  lostMitten: { name: 'Lost Mitten', description: 'One mitten, very warm, from somebody who is looking for it.' },

  // Quest items (names as in map/mapItems.js)
  guidebook: { name: 'Guidebook', description: 'A guide to the strange places ahead. Some of its pages are not in order.' },
  queen_map: { name: 'Compass to the Queen', description: 'A compass that always points at the Queen. Juju, the old kind.', juju: true,
    howTo: "Austine's alone: finding it completes his quest. Anyone else who picks it up breaks time." },
  ability_amulet: { name: 'Ability Amulet', description: 'An amulet that focuses a power into whoever holds it in hand. Juju.', juju: true,
    howTo: 'Keep it in your hand to use it. Austine: reads seals at once, auto-solves logic puzzles and shows the enemy\'s next move in battle. Chloe: lets her heal. Only Austine or Chloe can carry it.' }
};

// Each character's starting deck, designed to their grid (map/sylladex/modi.js). `slots` maps a slot index (reading
// order) to an item token; `hand` lists the hand's tokens. Isabela's cards come from pairDeck.js instead.
// Items only some characters may ever hold (the story needs them): nobody else can captchalogue them, from a chest, a
// reward or the floor, and a dropped or spilled card of one stays limited to these holders. The Ability Amulet is taken
// from Courtyard Droll by Tyson, handed to Austine, and passes between Austine and Chloe after that; the Compass to the
// Queen is Austine's (his last quest step). Tyson can carry the amulet, but nothing checks his power, and he has no time break.
export const ITEM_HOLDERS = {
  ability_amulet: ['austine', 'chloe', 'tyson'],
  queen_map: ['austine']
};

// The holder rule as a sentence: "Only Austine or Chloe can hold the Ability Amulet."
export function holderMessage(item) {
  const holders = ITEM_HOLDERS[item];
  if (!holders) return '';
  const cap = (id) => id[0].toUpperCase() + id.slice(1);
  const names = holders.length > 1 ? `${holders.slice(0, -1).map(cap).join(', ')} or ${cap(holders[holders.length - 1])}` : cap(holders[0]);
  return `Only ${names} can hold the ${SYLLADEX_ITEMS[item]?.name || item}.`;
}

export const START_DECKS = {
  // neat, every other card, all in reach
  opal: { slots: { 0: 'starChart', 2: 'telescope', 4: 'moonRock', 6: 'cometCandy' }, hand: [] },
  // crammed and messy, one slot free
  tyson: {
    slots: {
      0: 'hotSauce', 1: 'ductTape', 2: 'spareBomb', 3: 'gumWrapper', 4: 'fuseSpool', 5: 'bentFork', 6: 'matchbook',
      7: 'copperWire', 8: 'sparkPlug'
    },
    hand: []
  },
  // a checkerboard garden: the seeds are planted with room between them
  chloe: { slots: { 0: 'seedPacket', 2: 'handTrowel', 4: 'pressedFlower', 6: 'petTreat', 8: 'herbalTea' }, hand: [] },
  // around midnight on his clock face (12 slots): a few minutes fast, like his watch
  victor: { slots: { 11: 'pocketWatch', 0: 'hourglass', 1: 'coughDrop' }, hand: [] },
  // a jagged lightning bolt, two cards side by side in the middle, and one jawbreaker already in her hand
  alexis: {
    slots: { 0: 'sprayPaint', 4: 'sidewalkChalk', 7: 'brassKnuckles', 8: 'busTicket', 14: 'safetyPin' },
    hand: ['jawbreaker']
  },
  // the first eight slots, in alphabetical order of the names
  austine: {
    slots: {
      0: 'chessKnight', 1: 'eraser', 2: 'indexCards', 3: 'magnifyingGlass', 4: 'notebook', 5: 'pencil', 6: 'puzzleCube',
      7: 'trailMix'
    },
    hand: []
  },
  // scattered, one card buried in a pile (the one at 11 sits between two cards)
  nicholas: {
    slots: {
      2: 'sunglasses', 5: 'crumpledNote', 10: 'flashlight', 11: 'headphones', 12: 'keychain', 20: 'energyBar',
      23: 'looseChange'
    },
    hand: []
  },
  // her deck is the PAIR_START_TOKENS (pairDeck.js)
  isabela: { slots: {}, hand: [] }
};
