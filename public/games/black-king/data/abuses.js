// abuses.js: the Abuse pools, 10 per weapon and 5 for her hands. No magic and no props out of nowhere: hands, boots and the weapon she holds.
// Each has three parts: she gets hold of it, she makes a fool of it (`loop`: this stretch plays again for as long as the
// player mashes, up to TUNING.abuse.loops times), and an overkill finish. All times are seconds.
// `hits` in order; `boom`: which of them (0-based) is an explosion for the picture, the camera and the sound.
// The clip name is the animation key in anims/abuses/, which reads its times from here.
export const ABUSES = {
  whip: [
    { clip: 'abuse_whip_1', name: 'Giddy Up', duration: 4.2, loop: [1.4, 2.2], hits: [0.6, 1.6, 2, 2.85, 3.62], idea: 'Reins round its neck, down on all fours, and she rides it. Then she jumps off and takes the reins with her.' },
    { clip: 'abuse_whip_2', name: 'Bad Dog', duration: 3.9, loop: [1.2, 2], hits: [0.55, 1.4, 1.8, 2.95, 3.3], idea: 'On the leash and on its knees. A slap from the left, a slap from the right, and a pull into her boot.' },
    { clip: 'abuse_whip_3', name: 'Spinning Top', duration: 4, loop: [1.3, 2.1], hits: [0.45, 1.05, 1.5, 1.9, 3.35], idea: 'Winds it up, sets it spinning, keeps it going with the whip, and pushes it over with one finger.' },
    { clip: 'abuse_whip_4', name: 'Yo-Yo', duration: 4.2, loop: [1.1, 2.1], hits: [0.5, 1.6, 3.2], idea: 'Down to the floor, up to her hand, down to the floor. Then once round the world.' },
    { clip: 'abuse_whip_5', name: 'Tug of War', duration: 4.3, loop: [1.2, 2.2], hits: [0.5, 1.7, 2.85, 3.5], idea: 'She gives it the other end. It digs its heels in, it pulls, it is winning. She lets go.' },
    { clip: 'abuse_whip_6', name: 'Puppet Show', duration: 4.3, loop: [1.1, 2.1], hits: [0.5, 1.35, 1.85, 3.3], idea: 'Strings on its wrists. It waves, it dances, it boxes its own ears, and it takes a bow, with its face.' },
    { clip: 'abuse_whip_7', name: 'Kite', duration: 4.2, loop: [1.2, 2.2], hits: [0.5, 1.7, 3.15], idea: 'There is a good wind today. She lets it out, reels it in, and then there is no wind at all.' },
    { clip: 'abuse_whip_8', name: 'Shoe Shine', duration: 4.2, loop: [1.2, 2], hits: [0.5, 1.4, 1.8, 3.2], idea: 'Her boot on its back and the whip to and fro over its head, until she can see herself in it.' },
    { clip: 'abuse_whip_9', name: 'Return to Sender', duration: 4.3, loop: [1, 1.8], hits: [0.45, 1.4, 2.5, 3.2], idea: 'Wraps it up, turns it round, wraps it up some more, ties a bow, and posts it with her boot.' },
    { clip: 'abuse_whip_10', name: 'Limbo', duration: 4.2, loop: [1.1, 2.1], hits: [0.45, 1.6, 2.5, 3.3], idea: 'The rope is held out level, and it has to go under. Lower. Lower. That is as low as it goes.' }
  ],
  polearm: [
    { clip: 'abuse_polearm_1', name: 'Skipping Rope', duration: 4.2, loop: [0.9, 1.9], hits: [0.35, 2.35, 3.35], idea: 'Sweeps the pole under its feet and back. It has to jump, and jump, and then it does not jump.' },
    { clip: 'abuse_polearm_2', name: 'Drum Major', duration: 4, loop: [1.2, 2], hits: [0.55, 1.4, 1.8, 3.2], idea: 'Hooks it on the pole and twirls it like a baton. Up it goes, and the floor catches it.' },
    { clip: 'abuse_polearm_3', name: 'Spring Cleaning', duration: 4.2, loop: [1.4, 2.2], hits: [0.5, 1.6, 2, 3.05], idea: 'Off its feet, then she mops the floor with it, and sweeps it out.' },
    { clip: 'abuse_polearm_4', name: 'Pancake', duration: 4.2, loop: [1.1, 2.1], hits: [0.5, 1.9, 3.05], idea: 'Up off the flat of the blade, over once, and caught. The last one she lets go past.' },
    { clip: 'abuse_polearm_5', name: 'Short Arms', duration: 4.2, loop: [1.1, 1.9], hits: [0.45, 1.5, 2.75, 3.3], idea: 'Her hand on its forehead, its fists in the air between them. She steps aside, and leaves the pole.' },
    { clip: 'abuse_polearm_6', name: 'Rotisserie', duration: 4.3, loop: [1.1, 2.1], hits: [0.5, 1.6, 3.1], idea: 'On the spit, a turn, another turn. She tries it with a finger. Needs a little longer.' },
    { clip: 'abuse_polearm_7', name: 'Stand Up Straight', duration: 4.2, loop: [1, 2], hits: [0.45, 1.25, 1.75, 3.05], idea: 'Chin up. Shoulders back. Stomach in. Better. And over it goes.' },
    { clip: 'abuse_polearm_8', name: 'Colours', duration: 4.3, loop: [1.3, 2.1], hits: [0.5, 1.7, 3.2], idea: 'Runs it up the pole, salutes, and cuts the rope.' },
    { clip: 'abuse_polearm_9', name: 'Eight Ball', duration: 4.3, loop: [1.2, 2], hits: [0.5, 1.6, 2.75, 3.3], idea: 'It rolls up into a ball. She takes her time, lines it up, and calls the corner.' },
    { clip: 'abuse_polearm_10', name: 'Fishing', duration: 4.3, loop: [1.2, 2.2], hits: [0.55, 1.7, 3.2], idea: 'Something bites. She lets it wriggle, looks at how small it is, and throws it back.' }
  ],
  dualKnife: [
    { clip: 'abuse_dualKnife_1', name: 'Haircut', duration: 4, loop: [1.1, 1.9], hits: [0.45, 1.3, 1.7, 3.1], idea: 'Sits it down, trims it all round, shows it the back in the blade, and sends it out of the chair.' },
    { clip: 'abuse_dualKnife_2', name: 'Hold Still', duration: 4, loop: [1.2, 2], hits: [0.5, 1.4, 1.6, 1.8, 3.1], idea: 'Flat on its back with her boot on it. She stabs the floor all round its head. Then she stops missing.' },
    { clip: 'abuse_dualKnife_3', name: 'Piggyback', duration: 4.1, loop: [1.2, 2.2], hits: [0.7, 1.45, 1.95, 3.15], idea: 'Rides on its shoulders, steers it by the ears, and throws it with her legs.' },
    { clip: 'abuse_dualKnife_4', name: 'Chopsticks', duration: 4.2, loop: [1.1, 2.1], hits: [0.5, 1.35, 1.85, 3.1], idea: 'Picks it up by the head, dips it, dips it again, and decides she is not hungry.' },
    { clip: 'abuse_dualKnife_5', name: 'Drum Solo', duration: 4, loop: [1, 1.8], hits: [0.45, 1.15, 1.35, 1.55, 2.95], idea: 'Head, shoulder, shoulder, head. A roll, a twirl of the sticks, and the cymbals.' },
    { clip: 'abuse_dualKnife_6', name: 'Matador', duration: 4.4, loop: [1, 2.2], hits: [0.6, 1.6, 3.1], idea: 'It charges, she is not there. It charges again. The third time she leaves a foot behind.' },
    { clip: 'abuse_dualKnife_7', name: 'Autograph', duration: 4, loop: [1, 1.8], hits: [0.45, 1.2, 1.4, 1.6, 2.95], idea: 'Signs her name across its front, in a hurry, and dots the i.' },
    { clip: 'abuse_dualKnife_8', name: 'Ticklish', duration: 4.2, loop: [1.1, 1.9], hits: [0.45, 1.3, 1.5, 1.7, 3.05], idea: 'Tickles it with the points until it is rolling on the floor. She stops laughing first.' },
    { clip: 'abuse_dualKnife_9', name: 'Aeroplane', duration: 4.3, loop: [1.3, 2.3], hits: [0.5, 1.8, 3.2], idea: 'On her back, it goes on her feet, arms out, banking left, banking right. Then the engine stops.' },
    { clip: 'abuse_dualKnife_10', name: 'Behind You', duration: 4.2, loop: [0.9, 1.9], hits: [0.45, 1.2, 1.7, 3.1], idea: 'What is that over there? Smack. And that, over there? Smack. It will not look a third time.' }
  ],
  rpg: [
    { clip: 'abuse_rpg_1', name: 'Human Cannonball', duration: 4, loop: [1.2, 2], hits: [0.5, 1.4, 1.8, 3], boom: 3, idea: 'Head first into the tube, bumped on the floor to pack it down, and fired.' },
    { clip: 'abuse_rpg_2', name: 'Hold This', duration: 4.4, loop: [1.3, 2.1], hits: [1.5, 1.9, 3.5], boom: 2, idea: 'Hands it the rocket, pats it on the head, and walks away with her fingers in her ears.' },
    { clip: 'abuse_rpg_3', name: 'Whack-a-Mole', duration: 3.9, loop: [1, 1.8], hits: [0.45, 1.2, 1.6, 3], idea: 'Every time it lifts its head, the tube is there. Then a proper swing.' },
    { clip: 'abuse_rpg_4', name: 'Megaphone', duration: 4, loop: [1, 1.8], hits: [0.45, 1.3, 3], boom: 2, idea: 'She has something to say, and it is standing right in front of the other end.' },
    { clip: 'abuse_rpg_5', name: 'Peekaboo', duration: 4.3, loop: [1.2, 2.2], hits: [0.5, 1.7, 3.2], boom: 2, idea: 'There is something down there. Look closer. Closer. No, the other eye.' },
    { clip: 'abuse_rpg_6', name: 'Hot Seat', duration: 4.4, loop: [1.3, 2.1], hits: [0.55, 1.7, 2.7, 3.75], boom: 2, idea: 'Do sit down. It is quite comfortable, for a moment. She counts it down and waits for it to land.' },
    { clip: 'abuse_rpg_7', name: 'Rolling Pin', duration: 4.2, loop: [1, 1.8], hits: [0.5, 1.2, 1.6, 3.05], idea: 'Flat on the floor, and flatter. She rolls it out to the edges, and folds it.' },
    { clip: 'abuse_rpg_8', name: 'Mind Your Head', duration: 4.3, loop: [1, 2.2], hits: [0.5, 1.3, 1.9, 3.1], boom: 3, idea: 'The tube on her shoulder, and somebody calls. She turns round. And round again. It keeps standing there.' },
    { clip: 'abuse_rpg_9', name: 'Knock Knock', duration: 4.1, loop: [1, 1.8], hits: [0.45, 1.15, 1.35, 1.55, 2.95], idea: 'Knocks on its head, listens, knocks again. Nobody at home. She has another way in.' },
    { clip: 'abuse_rpg_10', name: 'Piñata', duration: 4.2, loop: [1.1, 2.1], hits: [0.5, 1.35, 1.85, 3.05], idea: 'Upside down by one foot. There must be sweets in there somewhere.' }
  ],
  bow: [
    { clip: 'abuse_bow_1', name: 'Slap Happy', duration: 4, loop: [1.1, 1.9], hits: [0.5, 1.3, 1.7, 3.05], idea: 'Its face, her bowstring, again and again. Then all of it goes on the string.' },
    { clip: 'abuse_bow_2', name: 'Dance', duration: 4, loop: [0.8, 1.6], hits: [0.45, 1, 1.4, 2.35, 3.2], idea: 'Pokes at one foot, then the other, faster than it can lift them. Then a boot, and an arrow.' },
    { clip: 'abuse_bow_3', name: 'Take a Seat', duration: 4.2, loop: [1.5, 2.3], hits: [0.5, 1.7, 2.1, 3.3], idea: 'Sits down on it, crosses her legs, and drums her heels on its head. The arrow is for when she gets up.' },
    { clip: 'abuse_bow_4', name: 'Get Back Here', duration: 4.3, loop: [1.1, 2.1], hits: [0.5, 1.7, 3.1], idea: 'It has somewhere to be. The bow goes round its neck like a cane, and it does not.' },
    { clip: 'abuse_bow_5', name: 'Cupid', duration: 4.4, loop: [1.4, 2.2], hits: [0.6, 1.8, 3.3], idea: 'One arrow, and it is in love, down on its knees. She is touched. She is really not.' },
    { clip: 'abuse_bow_6', name: 'Roly-Poly', duration: 4.2, loop: [1.2, 2.2], hits: [0.45, 0.8, 1.7, 3.05], idea: 'An arrow through each boot. Push it over and it comes straight back up. Push it harder.' },
    { clip: 'abuse_bow_7', name: 'Archery Lesson', duration: 4.3, loop: [1.2, 2.2], hits: [0.5, 1.7, 3.05], idea: 'Elbow up, chin in, and pull. Lovely. Now it can watch how it is really done.' },
    { clip: 'abuse_bow_8', name: 'Swing Set', duration: 4.3, loop: [1.1, 2.1], hits: [0.5, 1.35, 1.85, 2.9], idea: 'Up on the string, and a push. Higher. Higher. It never learned how to get off.' },
    { clip: 'abuse_bow_9', name: 'Wheel of Fortune', duration: 4.2, loop: [1, 2], hits: [0.5, 1.25, 1.75, 3.05], idea: 'Round and round it goes, click, click, click. It stops on: a boot.' },
    { clip: 'abuse_bow_10', name: 'Bullseye', duration: 4.1, loop: [1, 1.8], hits: [0.5, 1.2, 1.6, 3], idea: 'Turn round. Touch your toes. She checks the wind, and does not miss.' }
  ],
  ballAndChain: [
    { clip: 'abuse_ballAndChain_1', name: 'Tent Peg', duration: 4, loop: [1, 1.8], hits: [0.55, 1.4, 2.2, 3.05], idea: 'Bonk. It is a little shorter after each one.' },
    { clip: 'abuse_ballAndChain_2', name: 'Mind Your Toes', duration: 4.1, loop: [0.8, 1.8], hits: [0.55, 1.05, 1.55, 3.05], idea: 'The ball on its left foot. The ball on its right foot. Then it is nowhere near its feet.' },
    { clip: 'abuse_ballAndChain_3', name: 'Bouncy Castle', duration: 4.1, loop: [1.2, 2], hits: [0.5, 1.2, 1.6, 2, 3.15], idea: 'Hops up and down on its belly. The last time she brings the ball.' },
    { clip: 'abuse_ballAndChain_4', name: 'Strike', duration: 4.4, loop: [1.1, 2.1], hits: [0.45, 1.4, 1.85, 3.1], idea: 'Stand there. There. No, back. Every time it steps out of the lane she puts it back. Then she bowls.' },
    { clip: 'abuse_ballAndChain_5', name: 'Circus Act', duration: 4.2, loop: [1.1, 2.1], hits: [0.5, 1.6, 2.75, 3.3], idea: 'Up on the ball, and run. Faster. Then she remembers the ball is on a chain.' },
    { clip: 'abuse_ballAndChain_6', name: 'This Won\'t Hurt', duration: 4.3, loop: [1.1, 1.9], hits: [0.5, 1.3, 1.7, 2.95], idea: 'One end round a bad tooth, the other end on the ball. On three. One. Two.' },
    { clip: 'abuse_ballAndChain_7', name: 'Dribble', duration: 4, loop: [1, 1.8], hits: [0.5, 1.2, 1.6, 3.05], idea: 'It curls up into a ball, which is a mistake. Down, up, down, up, and a dunk.' },
    { clip: 'abuse_ballAndChain_8', name: 'Heavy Jewellery', duration: 4.2, loop: [1.1, 2.1], hits: [0.55, 1.6, 3.05], idea: 'It suits you. It gets half way up, and the necklace takes it down again.' },
    { clip: 'abuse_ballAndChain_9', name: 'Sleepy', duration: 4.3, loop: [0.9, 2.1], hits: [0.5, 1.2, 1.8, 3.2], idea: 'Follow the ball. Left. Right. Your eyes are getting heavy. So is the ball.' },
    { clip: 'abuse_ballAndChain_10', name: 'Near Miss', duration: 4.3, loop: [1, 2.2], hits: [0.45, 1.3, 1.9, 3.15], idea: 'Past the end of its nose. And back. Past the end of its nose. It breathes out. And back.' }
  ],
  axe: [
    { clip: 'abuse_axe_1', name: 'Stuck', duration: 4, loop: [1, 1.9], hits: [0.55, 3], idea: 'The axe goes in and will not come out. She pulls, and pulls, and puts a boot on its chest.' },
    { clip: 'abuse_axe_2', name: 'Chopping Block', duration: 4.2, loop: [1.3, 2.3], hits: [0.5, 1.8, 3.35], idea: 'On its knees, neck out. She takes aim, and misses on purpose. And again.' },
    { clip: 'abuse_axe_3', name: 'Slap Fight', duration: 3.9, loop: [0.9, 1.7], hits: [0.5, 1.1, 1.5, 2.95], idea: 'The flat of the axe, left cheek, right cheek, left cheek. Then from underneath.' },
    { clip: 'abuse_axe_4', name: 'Timber', duration: 4.3, loop: [1, 2], hits: [0.5, 1.25, 1.75, 3.1], idea: 'A chop on this side, a look with one eye shut, a chop on that side. Then one finger.' },
    { clip: 'abuse_axe_5', name: 'Coat Hook', duration: 4.1, loop: [1.1, 1.9], hits: [0.5, 1.3, 1.7, 2.95], idea: 'Hung up by the collar. She shakes it to see if anything falls out.' },
    { clip: 'abuse_axe_6', name: 'Fore', duration: 4.3, loop: [1.1, 1.9], hits: [0.5, 1.3, 1.7, 3], idea: 'It curls up. She lines up the shot, wiggles, lines it up again, and shades her eyes to see where it went.' },
    { clip: 'abuse_axe_7', name: 'Row Your Boat', duration: 4.3, loop: [1.2, 2.2], hits: [0.5, 1.4, 1.9, 3.15], idea: 'Sits down on it, takes the oar, and off they go, gently down the stream. Then the boat sinks.' },
    { clip: 'abuse_axe_8', name: 'Arm Wrestling', duration: 4.3, loop: [1.2, 2.2], hits: [0.5, 1.7, 3.05], idea: 'Both its hands on her one. It is red in the face. She yawns. All right then.' },
    { clip: 'abuse_axe_9', name: 'Grindstone', duration: 4.1, loop: [1.1, 1.9], hits: [0.5, 1.3, 1.5, 1.7, 3], idea: 'To and fro over its head, a thumb along the edge. Sharp enough? There is one way to find out.' },
    { clip: 'abuse_axe_10', name: 'Hammer Throw', duration: 4.2, loop: [1.2, 2.2], hits: [0.5, 1.7, 2.95], idea: 'By the ankle, and round, and round, and round. The record is the far end of the board.' }
  ],
  hand: [
    { clip: 'abuse_hand_1', name: 'Speed Bag', duration: 4.1, loop: [1, 1.8], hits: [0.45, 1.15, 1.35, 1.55, 2.95], idea: 'Its head goes to and fro on its neck like a speed bag. Then she winds up from the floor.' },
    { clip: 'abuse_hand_2', name: 'Pat-a-Cake', duration: 4.2, loop: [1.1, 2.1], hits: [0.5, 1.6, 3.05], idea: 'Right, left, both together. It is getting good at it. One more time, with its head in the middle.' },
    { clip: 'abuse_hand_3', name: 'Noogie', duration: 4.2, loop: [1.1, 1.9], hits: [0.5, 1.3, 1.7, 3.1], idea: 'Its head under her arm, her knuckles on the top of it. Then over backwards, both of them, it first.' },
    { clip: 'abuse_hand_4', name: 'Behind You', duration: 4.3, loop: [1, 2], hits: [0.45, 1.25, 1.75, 3.1], idea: 'A tap on one shoulder, and it looks. A tap on the other, and it looks. There she is.' },
    { clip: 'abuse_hand_5', name: 'Got Your Nose', duration: 4.3, loop: [1.2, 2.2], hits: [0.55, 1.7, 3.1], idea: 'She has it, look, there between her fingers. Up high. It jumps for it. She gives it back, all at once.' }
  ]
};
