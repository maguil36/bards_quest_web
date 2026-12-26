// index.js: every clip by name. Plain clips are { duration, loop, keys }. Abuse entries are pairs
// { duration, attacker, victim, offset, hits } (see author.js). Names:
//   locomotion: idle run jump airJump fall land block parry dodge hurt death wallRun taunt heal
//   pawn:       pawn_idle pawn_walk pawn_run pawn_circle pawn_windup pawn_strike pawn_recover pawn_flinch
//               pawn_launched pawn_getUp pawn_scaredHop pawn_flee pawn_regroup pawn_rally pawn_broken pawn_death
//   weapons:    whip_L1..L4 whip_H1 whip_H2 whip_E1 whip_E2 whip_LA whip_A1 whip_A2 whip_AS whip_SW (and axe_*)
//   abuses:     abuse_whip_1..3, abuse_axe_1..3 (pairs)
import { POLEARM_CLIPS } from './weapons/polearm.js';
import { ABUSES_POLEARM } from './abuses/polearm.js';
import { DUAL_KNIFE_CLIPS } from './weapons/dualKnife.js';
import { ABUSES_DUAL_KNIFE } from './abuses/dualKnife.js';
import { RPG_CLIPS } from './weapons/rpg.js';
import { ABUSES_RPG } from './abuses/rpg.js';
import { BOW_CLIPS } from './weapons/bow.js';
import { ABUSES_BOW } from './abuses/bow.js';
import { BALL_AND_CHAIN_CLIPS } from './weapons/ballAndChain.js';
import { ABUSES_BALL_AND_CHAIN } from './abuses/ballAndChain.js';
import { LOCOMOTION } from './locomotion.js';
import { PAWN_CLIPS } from './pawn.js';
import { HEAVY_CLIPS } from './heavy.js';
import { FOE_CLIPS } from './foes.js';
import { WHIP_CLIPS } from './weapons/whip.js';
import { AXE_CLIPS } from './weapons/axe.js';
import { CARRY_CLIPS } from './weapons/carry.js';
import { ABUSES_WHIP } from './abuses/whip.js';
import { ABUSES_AXE } from './abuses/axe.js';
import { ANNIHILATE_CLIPS } from './annihilate.js';
import { FLIGHT_CLIPS } from './flight.js';

export const ABUSES = { ...ABUSES_WHIP, ...ABUSES_AXE, ...ABUSES_POLEARM, ...ABUSES_DUAL_KNIFE, ...ABUSES_RPG, ...ABUSES_BOW, ...ABUSES_BALL_AND_CHAIN };

export const CLIPS = { ...LOCOMOTION, ...FLIGHT_CLIPS, ...PAWN_CLIPS, ...HEAVY_CLIPS, ...FOE_CLIPS, ...CARRY_CLIPS, ...WHIP_CLIPS, ...AXE_CLIPS, ...POLEARM_CLIPS, ...DUAL_KNIFE_CLIPS, ...RPG_CLIPS, ...BOW_CLIPS, ...BALL_AND_CHAIN_CLIPS, ...ANNIHILATE_CLIPS, ...ABUSES };

// Clip groups for the preview tool and tests.
export const GROUPS = {
  locomotion: Object.keys(LOCOMOTION),
  pawn: Object.keys(PAWN_CLIPS),
  heavy: Object.keys(HEAVY_CLIPS),
  whip: Object.keys(WHIP_CLIPS),
  axe: Object.keys(AXE_CLIPS),
  abuse: Object.keys(ABUSES),
};

export const isPair = (c) => !!c && 'attacker' in c && 'victim' in c;
