// abuses.js: the Abuse pools, 3 per weapon. No magic and no props out of nowhere: hands, boots and the weapon she holds.
// Each has three parts: she gets hold of it, she makes a fool of it (`loop`: this stretch plays again for as long as the
// player mashes, up to TUNING.abuse.loops times), and an overkill finish. All times are seconds.
// `hits` in order; `boom`: which of them (0-based) is an explosion for the picture, the camera and the sound.
// The clip name is the animation key in anims/abuses/, which reads its times from here.
export const ABUSES = {
  whip: [
    { clip: 'abuse_whip_1', name: 'Giddy Up', duration: 4.2, loop: [1.4, 2.2], hits: [0.6, 1.6, 2, 2.85, 3.62], idea: 'Reins round its neck, down on all fours, and she rides it. Then she jumps off and takes the reins with her.' },
    { clip: 'abuse_whip_2', name: 'Bad Dog', duration: 3.9, loop: [1.2, 2], hits: [0.55, 1.4, 1.8, 2.95, 3.3], idea: 'On the leash and on its knees. A slap from the left, a slap from the right, and a pull into her boot.' },
    { clip: 'abuse_whip_3', name: 'Spinning Top', duration: 4, loop: [1.3, 2.1], hits: [0.45, 1.05, 1.5, 1.9, 3.35], idea: 'Winds it up, sets it spinning, keeps it going with the whip, and pushes it over with one finger.' }
  ],
  polearm: [
    { clip: 'abuse_polearm_1', name: 'Skipping Rope', duration: 4.2, loop: [0.9, 1.9], hits: [0.35, 2.35, 3.35], idea: 'Sweeps the pole under its feet and back. It has to jump, and jump, and then it does not jump.' },
    { clip: 'abuse_polearm_2', name: 'Drum Major', duration: 4, loop: [1.2, 2], hits: [0.55, 1.4, 1.8, 3.2], idea: 'Hooks it on the pole and twirls it like a baton. Up it goes, and the floor catches it.' },
    { clip: 'abuse_polearm_3', name: 'Spring Cleaning', duration: 4.2, loop: [1.4, 2.2], hits: [0.5, 1.6, 2, 3.05], idea: 'Off its feet, then she mops the floor with it, and sweeps it out.' }
  ],
  dualKnife: [
    { clip: 'abuse_dualKnife_1', name: 'Haircut', duration: 4, loop: [1.1, 1.9], hits: [0.45, 1.3, 1.7, 3.1], idea: 'Sits it down, trims it all round, shows it the back in the blade, and sends it out of the chair.' },
    { clip: 'abuse_dualKnife_2', name: 'Hold Still', duration: 4, loop: [1.2, 2], hits: [0.5, 1.4, 1.6, 1.8, 3.1], idea: 'Flat on its back with her boot on it. She stabs the floor all round its head. Then she stops missing.' },
    { clip: 'abuse_dualKnife_3', name: 'Piggyback', duration: 4.1, loop: [1.2, 2.2], hits: [0.7, 1.45, 1.95, 3.15], idea: 'Rides on its shoulders, steers it by the ears, and throws it with her legs.' }
  ],
  rpg: [
    { clip: 'abuse_rpg_1', name: 'Human Cannonball', duration: 4, loop: [1.2, 2], hits: [0.5, 1.4, 1.8, 3], boom: 3, idea: 'Head first into the tube, bumped on the floor to pack it down, and fired.' },
    { clip: 'abuse_rpg_2', name: 'Hold This', duration: 4.4, loop: [1.3, 2.1], hits: [1.5, 1.9, 3.5], boom: 2, idea: 'Hands it the rocket, pats it on the head, and walks away with her fingers in her ears.' },
    { clip: 'abuse_rpg_3', name: 'Whack-a-Mole', duration: 3.9, loop: [1, 1.8], hits: [0.45, 1.2, 1.6, 3], idea: 'Every time it lifts its head, the tube is there. Then a proper swing.' }
  ],
  bow: [
    { clip: 'abuse_bow_1', name: 'Slap Happy', duration: 4, loop: [1.1, 1.9], hits: [0.5, 1.3, 1.7, 3.05], idea: 'Its face, her bowstring, again and again. Then all of it goes on the string.' },
    { clip: 'abuse_bow_2', name: 'Dance', duration: 4, loop: [0.8, 1.6], hits: [0.45, 1, 1.4, 2.35, 3.2], idea: 'Pokes at one foot, then the other, faster than it can lift them. Then a boot, and an arrow.' },
    { clip: 'abuse_bow_3', name: 'Take a Seat', duration: 4.2, loop: [1.5, 2.3], hits: [0.5, 1.7, 2.1, 3.3], idea: 'Sits down on it, crosses her legs, and drums her heels on its head. The arrow is for when she gets up.' }
  ],
  ballAndChain: [
    { clip: 'abuse_ballAndChain_1', name: 'Tent Peg', duration: 4, loop: [1, 1.8], hits: [0.55, 1.4, 2.2, 3.05], idea: 'Bonk. It is a little shorter after each one.' },
    { clip: 'abuse_ballAndChain_2', name: 'Mind Your Toes', duration: 4.1, loop: [0.8, 1.8], hits: [0.55, 1.05, 1.55, 3.05], idea: 'The ball on its left foot. The ball on its right foot. Then it is nowhere near its feet.' },
    { clip: 'abuse_ballAndChain_3', name: 'Bouncy Castle', duration: 4.1, loop: [1.2, 2], hits: [0.5, 1.2, 1.6, 2, 3.15], idea: 'Hops up and down on its belly. The last time she brings the ball.' }
  ],
  axe: [
    { clip: 'abuse_axe_1', name: 'Stuck', duration: 4, loop: [1, 1.9], hits: [0.55, 3], idea: 'The axe goes in and will not come out. She pulls, and pulls, and puts a boot on its chest.' },
    { clip: 'abuse_axe_2', name: 'Chopping Block', duration: 4.2, loop: [1.3, 2.3], hits: [0.5, 1.8, 3.35], idea: 'On its knees, neck out. She takes aim, and misses on purpose. And again.' },
    { clip: 'abuse_axe_3', name: 'Slap Fight', duration: 3.9, loop: [0.9, 1.7], hits: [0.5, 1.1, 1.5, 2.95], idea: 'The flat of the axe, left cheek, right cheek, left cheek. Then from underneath.' }
  ]
};
