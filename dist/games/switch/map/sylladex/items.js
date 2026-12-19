// items.js: the sylladex item catalogue. `use: { heal }` restores `heal` of the holder's max HP on the map (USE on a
// fetchable card). `juju` marks the JUJU tag. START_ITEMS is each character's starting deck, in captchalogue order (the
// last is the top). Isabela's found items live in mapAlchemy.js (FOUND_ITEMS); her pair deck starts empty here.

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

  // Found on the map
  coldPizza: { name: 'Cold Pizza', description: 'Last night\'s slice. Still good, somehow.', use: { heal: 0.3 } },
  glowStick: { name: 'Glow Stick', description: 'Snap it and it glows for hours, in a colour you did not choose.' },
  rubberDuck: { name: 'Rubber Duck', description: 'It squeaks. It has heard all your problems and says nothing.' },
  yoyo: { name: 'Yo-yo', description: 'It goes up, it comes down, and it always comes back to you.' },
  bottleCap: { name: 'Bottle Cap', description: 'Rusty on one side. A collector would call it a rare find.' },
  lostMitten: { name: 'Lost Mitten', description: 'One mitten, very warm, from somebody who is looking for it.' },

  // Quest items (names as in map/mapItems.js)
  necessary_item: { name: 'Necessary Item', description: 'The item Tyson was asked to find. Someone is waiting for it.' },
  guidebook: { name: 'Guidebook', description: 'A guide to the strange places ahead. Some of its pages are not in order.' },
  queen_map: { name: 'Compass to the Queen', description: 'A compass that always points at the Queen. Juju, the old kind.', juju: true },
  ability_amulet: { name: 'Ability Amulet', description: 'An amulet that focuses a power into whoever holds it. Juju.', juju: true }
};

export const START_ITEMS = {
  opal: ['starChart', 'moonRock', 'telescope', 'cometCandy'],
  alexis: ['sprayPaint', 'brassKnuckles', 'jawbreaker'],
  tyson: ['fuseSpool', 'ductTape', 'matchbook', 'spareBomb', 'hotSauce'],
  austine: ['notebook', 'pencil', 'puzzleCube', 'trailMix'],
  nicholas: ['flashlight', 'sunglasses', 'energyBar'],
  chloe: ['seedPacket', 'pressedFlower', 'herbalTea'],
  victor: ['pocketWatch', 'hourglass', 'coughDrop'],
  isabela: []
};
