// abuses.js: the Abuse pools, 3 clips per weapon. `hits` are times as a fraction (0..1) of the clip, in order.
// The clip name is the animation key in anims/abuses/. Adding one means adding an entry here and a clip file.
export const ABUSES = {
  whip: [
    { clip: 'abuse_whip_1', name: 'Lash Carousel', duration: 2.0, hits: [0.3, 0.5, 0.7, 0.9], idea: 'Wraps her arms in the whip, spins it in a circle, and lashes it into the ground four times.' },
    { clip: 'abuse_whip_2', name: 'Leash Yank', duration: 1.4, hits: [0.35, 0.6], idea: 'Loops the whip round its neck, hauls it onto its toes, and slams it down twice.' },
    { clip: 'abuse_whip_3', name: 'Final Crack', duration: 2.4, hits: [0.45, 0.75, 0.95], idea: 'Drags it along the floor by the whip, cracks it in the air, and drives it down with a shriek.' }
  ],
  polearm: [
    { clip: 'abuse_polearm_1', name: 'Impale Spin', duration: 2.2, hits: [0.3, 0.6, 0.9], idea: 'Jams the shaft under its chin, spins it round, and twirls the polearm in a full circle.' },
    { clip: 'abuse_polearm_2', name: 'Skewer Stomp', duration: 1.5, hits: [0.4, 0.7], idea: 'Pins it to the floor with the head through its shoulder, stomps the shaft, and jabs upward.' },
    { clip: 'abuse_polearm_3', name: 'Broom Sweep', duration: 1.8, hits: [0.25, 0.5, 0.75], idea: 'Sweeps the staff across like a broom, then cracks it down twice on the way back.' }
  ],
  dualKnife: [
    { clip: 'abuse_dualKnife_1', name: 'Flurry of Spite', duration: 1.6, hits: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6], idea: 'A blur of blades: quick X-shaped cuts across its chest, back, and face.' },
    { clip: 'abuse_dualKnife_2', name: 'Backstab Ballet', duration: 2.0, hits: [0.3, 0.45, 0.6, 0.85], idea: 'Circles behind it, stabs both knees, then flips it over her shoulder.' },
    { clip: 'abuse_dualKnife_3', name: 'Throat Tease', duration: 1.2, hits: [0.5, 0.8], idea: 'Taps each knife to its throat as if teasing it, then drives both in at once.' }
  ],
  rpg: [
    { clip: 'abuse_rpg_1', name: 'Point-Blank Pop', duration: 1.6, hits: [0.5], idea: 'Shoves the launcher into its face and fires a short blast that sends it spinning.' },
    { clip: 'abuse_rpg_2', name: 'Reload Taunt', duration: 2.2, hits: [0.3, 0.8], idea: 'Taunts it, reloads with a loud clank in its face, then fires twice at point-blank.' },
    { clip: 'abuse_rpg_3', name: 'Spare Shell', duration: 1.8, hits: [0.6], idea: 'Hooks an arm round its neck and drops a spare shell beside its ear, then kicks it away.' }
  ],
  bow: [
    { clip: 'abuse_bow_1', name: 'Fencing Lesson', duration: 1.4, hits: [0.35, 0.6, 0.85], idea: 'Jabs the bow tip into its ribs and across its jaw, fencing it three times.' },
    { clip: 'abuse_bow_2', name: 'String Snap', duration: 2.0, hits: [0.55], idea: 'Loops the bowstring round its throat, pulls it taut, and yanks it off its feet.' },
    { clip: 'abuse_bow_3', name: 'Arrow Fan', duration: 2.3, hits: [0.25, 0.45, 0.65, 0.85], idea: 'Fans arrows into the floor around its feet, then pins it with the last one.' }
  ],
  ballAndChain: [
    { clip: 'abuse_ballAndChain_1', name: 'Wrecking Wind-up', duration: 2.4, hits: [0.6, 0.8], idea: 'Swings the ball in a huge circle over her head and crashes it onto its back, then drags it.' },
    { clip: 'abuse_ballAndChain_2', name: 'Chain Wrap', duration: 1.8, hits: [0.4, 0.7], idea: 'Wraps the chain round its body, lifts it by the chain, and slams the ball into the floor twice.' },
    { clip: 'abuse_ballAndChain_3', name: 'Anchor Drop', duration: 1.3, hits: [0.5], idea: 'Hurls the ball up, catches it on the way down, and grinds it through the enemy.' }
  ],
  axe: [
    { clip: 'abuse_axe_1', name: 'Splitting Hymn', duration: 1.8, hits: [0.5], idea: 'Plants the axe on its shoulder, hacks down through the chest, and kicks the body off the blade.' },
    { clip: 'abuse_axe_2', name: 'Double Cleave', duration: 2.0, hits: [0.3, 0.6], idea: 'A wide horizontal cleave, then a furious overhead chop.' },
    { clip: 'abuse_axe_3', name: 'Grinder Finale', duration: 2.4, hits: [0.4, 0.65, 0.9], idea: 'Spins the axe round her waist like a fan, then splits it top to bottom with a flourish.' }
  ]
};
