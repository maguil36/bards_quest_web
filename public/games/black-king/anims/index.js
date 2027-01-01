// index.js: every clip by name. Plain clips are { duration, loop, keys }. Abuse entries are pairs
// { duration, attacker, victim, offset, hits } (see author.js). Names:
//   locomotion: idle run jump airJump fall land block parry dodge hurt death wallRun taunt heal
//   enemies:    pawn_* shield_* ranged_* rook_* bishop_*: attacks and reactions in foes.js, stances, runs, hits and deaths in
//               foesBody.js, on the whip, disarmed and quirks in foesActs.js, squad manners and orders in foesSquad.js. A number at the end is a variant (data/enemyLook.js and ENEMY_CLIPS say which state uses which)
//   weapons:    whip_L1..L4 whip_H1 whip_H2 whip_E1 whip_E2 whip_LA whip_A1 whip_A2 whip_AS whip_SW (and axe_*)
//   abuses:     abuse_whip_1..10, abuse_axe_1..10 ... (pairs; 1 to 3 in abuses/<weapon>.js, 4 to 10 in abuses/<weapon>2.js), abuse_hand_1..5
import { POLEARM_CLIPS } from './weapons/polearm.js';
import { ABUSES_POLEARM } from './abuses/polearm.js';
import POLEARM_2 from './abuses/polearm2.js';
import { DUAL_KNIFE_CLIPS } from './weapons/dualKnife.js';
import { ABUSES_DUAL_KNIFE } from './abuses/dualKnife.js';
import DUAL_KNIFE_2 from './abuses/dualKnife2.js';
import { RPG_CLIPS } from './weapons/rpg.js';
import { ABUSES_RPG } from './abuses/rpg.js';
import RPG_2 from './abuses/rpg2.js';
import { BOW_CLIPS } from './weapons/bow.js';
import { ABUSES_BOW } from './abuses/bow.js';
import BOW_2 from './abuses/bow2.js';
import { HAND_CLIPS } from './weapons/hand.js';
import HAND_ABUSES from './abuses/hand.js';
import { BALL_AND_CHAIN_CLIPS } from './weapons/ballAndChain.js';
import { ABUSES_BALL_AND_CHAIN } from './abuses/ballAndChain.js';
import BALL_AND_CHAIN_2 from './abuses/ballAndChain2.js';
import { LOCOMOTION } from './locomotion.js';
import { FOE_CLIPS } from './foes.js';
import { FOE_BODY } from './foesBody.js';
import { FOE_ACTS } from './foesActs.js';
import { FOE_SQUAD } from './foesSquad.js';
import { COUNTER_CLIPS } from './weapons/counters.js';
import { WHIP_CLIPS } from './weapons/whip.js';
import { AXE_CLIPS } from './weapons/axe.js';
import { CARRY_CLIPS } from './weapons/carry.js';
import { SWAP_CLIPS } from './weapons/swaps.js';
import { ABUSES_WHIP } from './abuses/whip.js';
import WHIP_2 from './abuses/whip2.js';
import { ABUSES_AXE } from './abuses/axe.js';
import AXE_2 from './abuses/axe2.js';
import { ANNIHILATE_CLIPS } from './annihilate.js';
import { FLIGHT_CLIPS } from './flight.js';
import { FUGUE_CLIPS } from './weapons/fugue.js';
import { RAGE_UNLOCK_CLIPS } from './weapons/rageUnlock.js';
import { VIBRATO_COUNTER_CLIPS } from './weapons/vibratoCounter.js';
import { CARD_CLIPS } from './weapons/cards.js';
import { SKY_A_CLIPS } from './weapons/skyA.js';
import { SKY_B_CLIPS } from './weapons/skyB.js';

export const ABUSES = { ...ABUSES_WHIP, ...ABUSES_AXE, ...ABUSES_POLEARM, ...ABUSES_DUAL_KNIFE, ...ABUSES_RPG, ...ABUSES_BOW, ...ABUSES_BALL_AND_CHAIN,
  ...WHIP_2, ...AXE_2, ...RPG_2, ...BOW_2, ...BALL_AND_CHAIN_2, ...POLEARM_2, ...DUAL_KNIFE_2, ...HAND_ABUSES };

export const CLIPS = { ...LOCOMOTION, ...FLIGHT_CLIPS, ...FOE_BODY, ...FOE_CLIPS, ...FOE_ACTS, ...FOE_SQUAD, ...COUNTER_CLIPS, ...CARRY_CLIPS, ...SWAP_CLIPS, ...WHIP_CLIPS, ...AXE_CLIPS, ...POLEARM_CLIPS, ...DUAL_KNIFE_CLIPS, ...RPG_CLIPS, ...BOW_CLIPS, ...BALL_AND_CHAIN_CLIPS, ...HAND_CLIPS, ...ANNIHILATE_CLIPS, ...FUGUE_CLIPS, ...RAGE_UNLOCK_CLIPS, ...VIBRATO_COUNTER_CLIPS, ...CARD_CLIPS, ...SKY_A_CLIPS, ...SKY_B_CLIPS, ...ABUSES };

// Clip groups for the preview tool and tests.
export const GROUPS = {
  locomotion: Object.keys(LOCOMOTION),
  pawn: Object.keys(CLIPS).filter((n) => /^(pawn|shield|ranged)_/.test(n)),
  heavy: Object.keys(CLIPS).filter((n) => /^(rook|bishop)_/.test(n)),
  whip: Object.keys(WHIP_CLIPS),
  axe: Object.keys(AXE_CLIPS),
  abuse: Object.keys(ABUSES),
};

export const isPair = (c) => !!c && 'attacker' in c && 'victim' in c;
