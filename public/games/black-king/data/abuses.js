// abuses.js: the Abuse pools, 3 clips per weapon. `hits` are times as a fraction (0..1) of the clip, in order.
// `boom`: which of the hits (0-based) is an explosion, for the picture, the camera and the sound. It does no damage.
// The clip name is the animation key in anims/abuses/. Adding one means adding an entry here and a clip file.
export const ABUSES = {
  whip: [
    { clip: 'abuse_whip_1', name: 'Lash Carousel', duration: 2.4, hits: [0.2, 0.42, 0.62, 0.86], idea: 'Ropes an ankle, swings it round over her head twice, and slams it down.' },
    { clip: 'abuse_whip_2', name: 'Walkies', duration: 2.4, hits: [0.32, 0.6, 0.74, 0.92], idea: 'Leashes its neck, pulls it down on all fours, stands on its back and smacks it.' },
    { clip: 'abuse_whip_3', name: 'Spinning Top', duration: 2.8, hits: [0.16, 0.38, 0.87], idea: 'Winds the whip round it, pulls, lets it spin, and pushes it over with one finger.' }
  ],
  polearm: [
    { clip: 'abuse_polearm_1', name: 'Catapult', duration: 2.6, hits: [0.33, 0.74], idea: 'Digs under its feet, heaves it into the sky, and holds the pole up for the way down.' },
    { clip: 'abuse_polearm_2', name: 'Flag Day', duration: 2.4, hits: [0.17, 0.78], idea: 'Runs it through, waves it over her head like a flag, and flicks it off the end.' },
    { clip: 'abuse_polearm_3', name: 'Spring Cleaning', duration: 2.4, hits: [0.18, 0.48, 0.63, 0.82], idea: 'Sweeps it off its feet, then beats it like a rug.' }
  ],
  dualKnife: [
    { clip: 'abuse_dualKnife_1', name: 'Already Dead', duration: 2.6, hits: [0.1, 0.17, 0.24, 0.31, 0.38, 0.45, 0.855], idea: 'A dozen stabs. She turns her back and puts the blades together. Then it falls.' },
    { clip: 'abuse_dualKnife_2', name: 'Backstab Ballet', duration: 2.4, hits: [0.44, 0.6, 0.93], idea: 'Slides through its legs, stabs it back to back without looking, and leaps home over its head.' },
    { clip: 'abuse_dualKnife_3', name: 'Piggyback', duration: 2.6, hits: [0.42, 0.55, 0.68], idea: 'Sits on its shoulders while it runs about, and does not stop stabbing.' }
  ],
  rpg: [
    { clip: 'abuse_rpg_1', name: 'Lift-off', duration: 2.6, hits: [0.17, 0.455, 0.88], boom: 1, idea: 'Hoists it on the end of the tube and fires. It comes back down.' },
    { clip: 'abuse_rpg_2', name: 'Hold This', duration: 3.0, hits: [0.67], boom: 0, idea: 'Hands it the rocket, pats its head, and walks away with her fingers in her ears.' },
    { clip: 'abuse_rpg_3', name: 'Fore', duration: 2.6, hits: [0.525], idea: 'It curls up in a ball. She takes a golf swing with the tube.' }
  ],
  bow: [
    { clip: 'abuse_bow_1', name: 'Fencing Lesson', duration: 2.2, hits: [0.26, 0.46, 0.67], idea: 'Two jabs with the tip of the bow, one across the face, and a salute.' },
    { clip: 'abuse_bow_2', name: 'Express Delivery', duration: 2.6, hits: [0.74], idea: 'Puts it on the bowstring and fires it.' },
    { clip: 'abuse_bow_3', name: 'Clay Pigeon', duration: 2.6, hits: [0.13, 0.36, 0.56, 0.78], idea: 'Kicks it into the air and keeps it there, arrow by arrow.' }
  ],
  ballAndChain: [
    { clip: 'abuse_ballAndChain_1', name: 'Tent Peg', duration: 2.8, hits: [0.285, 0.535, 0.795], idea: 'Three blows on the head. It is a little shorter after each.' },
    { clip: 'abuse_ballAndChain_2', name: 'Plus One', duration: 2.6, hits: [0.3, 0.55, 0.78], idea: 'Chains it to the ball, spins it round, and lets go of both.' },
    { clip: 'abuse_ballAndChain_3', name: 'Look Up', duration: 3.0, hits: [0.775], idea: 'Throws the ball straight up, moves it one step to the left, and points.' }
  ],
  axe: [
    { clip: 'abuse_axe_1', name: 'Stuck', duration: 2.8, hits: [0.225, 0.755], idea: 'The axe goes in and will not come out. She puts a boot on its chest.' },
    { clip: 'abuse_axe_2', name: 'Timber', duration: 3.0, hits: [0.18, 0.34, 0.875], idea: 'A cut from each side, one finger, and a shout to warn the others.' },
    { clip: 'abuse_axe_3', name: 'Grindstone', duration: 2.8, hits: [0.17, 0.35, 0.5, 0.91], idea: 'Hooks it on the axe, spins four times, throws it up, and meets it on the way down.' }
  ]
};
