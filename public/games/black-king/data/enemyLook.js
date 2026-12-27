// enemyLook.js: how each enemy type looks. `clips` maps a sim state to { clip, move? }; a state missing here uses
// ENEMY_CLIPS in visuals.js, where lists and `landed` are explained. `move` replaces the clip while the enemy is moving, `enraged` while moving antagonized.
// `attacks` maps the attack or spell named by a windup event to one clip for the whole attack (`<name>2` is the second
// cut of a combo). `rest`: seconds of clip after the blow (strike + recovery). `late`: the blow lands this long into the
// strike. `contact` instead of `rest`: the clip is stretched so this point (0..1) lands as the windup ends.
import { PAWN_MOVES } from './enemyAI.js';
import { ROOK_AI } from './enemies-heavy.js';
const move = (clip, m, late = 0) => ({ clip, rest: m.strike + m.recover - late, late });
const PAWN_ATTACKS = {
  slash: move('pawn_slash', PAWN_MOVES.slash), thrust: move('pawn_thrust', PAWN_MOVES.thrust), spin: move('pawn_spin', PAWN_MOVES.spin),
  combo: move('pawn_combo', { strike: PAWN_MOVES.combo.strike, recover: PAWN_MOVES.combo.gap }), combo2: move('pawn_combo2', PAWN_MOVES.combo),
  leap: move('pawn_leap', PAWN_MOVES.leap, PAWN_MOVES.leap.hitFrom), feint: move('pawn_feint', PAWN_MOVES.feint)
};
const PAWN_CLIPS = {
  idle: { clip: ['pawn_idle', 'pawn_idle2'], move: 'pawn_stalk', enraged: 'pawn_rageRun' }, circle: { clip: ['pawn_idle', 'pawn_idle2'], move: 'pawn_stalk', enraged: 'pawn_rageRun' },
  advance: { clip: 'pawn_stalk', move: 'pawn_run', enraged: 'pawn_rageRun' }, regroup: { clip: 'pawn_regroup', move: 'pawn_run' },
  recover: { clip: 'pawn_idle' }, enraged: { clip: 'pawn_enraged' }, dazed: { clip: 'pawn_dazed' },
  confused: { clip: 'pawn_dazed', move: 'pawn_dazed' }
};
// `moods`: while it is calm, an enemy with this mood (e.mood) shows [standing, moving] instead.
const TIMID = { ...PAWN_CLIPS, circle: { ...PAWN_CLIPS.circle, moods: { wary: [['pawn_wary', 'pawn_wary2', 'pawn_wary'], 'pawn_waryWalk'], sneak: ['pawn_lurk', 'pawn_creep'] } } };
const LEAD = { ...PAWN_CLIPS, circle: { clip: 'lead_stand', move: 'lead_walk', enraged: 'pawn_rageRun' } };
const HIDES = { duck: ['ranged_duck', 'ranged_run'], scurry: ['ranged_duck', 'ranged_scurry'] };
export const ENEMY_LOOK = {
  pawn: { color: 0xe8e2d0, weapon: 'pawnSword', clips: TIMID, attacks: PAWN_ATTACKS },
  leadPawn: { color: 0xf4ecd6, weapon: 'pawnSword', clips: LEAD, attacks: PAWN_ATTACKS },   // crown and cape: render/foeDress.js
  shieldPawn: {
    color: 0x9aa7b8, weapon: 'pawnSword', offhand: 'shield',
    clips: { idle: { clip: 'shield_block', move: 'shield_walk' }, circle: { clip: 'shield_block', move: 'shield_walk' }, advance: { clip: 'shield_block', move: 'shield_walk' }, recover: { clip: 'shield_block' }, stagger: { clip: 'shield_break' }, enraged: { clip: 'pawn_enraged' }, dazed: { clip: 'pawn_dazed' }, confused: { clip: 'pawn_dazed', move: 'pawn_dazed' } },
    attacks: { bash: move('shield_bash', PAWN_MOVES.bash), slash: move('shield_slash', PAWN_MOVES.slash) },
    // Once the shield is gone it moves like a sword pawn.
    brokenClips: { ...TIMID, stagger: { clip: 'shield_break' } }
  },
  rangedPawn: {
    color: 0x6ec3c9, weapon: 'blaster',
    clips: { idle: { clip: 'ranged_idle', move: 'ranged_run' }, circle: { clip: 'ranged_idle', move: 'ranged_run', moods: HIDES }, advance: { clip: 'ranged_idle', move: 'ranged_run' }, recover: { clip: 'ranged_idle', move: 'ranged_run' }, windup: { clip: 'ranged_aim' }, strike: { clip: 'ranged_shoot' }, enraged: { clip: 'pawn_enraged' }, dazed: { clip: 'pawn_dazed' }, confused: { clip: 'pawn_dazed', move: 'pawn_dazed' } }
  },
  rook: { color: 0x7d6a58, weapon: 'club', build: 'heavy',
    clips: {
      idle: { clip: ['rook_idle', 'rook_idle2'] }, walk: { clip: 'rook_idle', move: 'rook_walk', enraged: 'rook_run' }, windup: { clip: 'rook_idle' },
      strike: { clip: 'rook_idle' }, recover: { clip: 'rook_idle' }, charge: { clip: 'rook_charge' }, stagger: { clip: 'rook_stagger' },
      enraged: { clip: 'rook_enraged' }, dazed: { clip: 'rook_dazed' }, confused: { clip: 'rook_dazed', move: 'rook_dazed' },
      flinch: { clip: 'rook_stagger' }, broken: { clip: 'rook_broken' }, abused: { clip: 'rook_broken' }, dead: { clip: 'rook_death' }
    },
    attacks: { slam: move('rook_slam', ROOK_AI.slam), stomp: move('rook_stomp', ROOK_AI.stomp), sweep: move('rook_sweep', ROOK_AI.sweep),
      backhand: move('rook_backhand', ROOK_AI.backhand), charge: { clip: 'rook_paw', contact: 1 } } },
  bishop: { color: 0x8f6fc4, weapon: 'staff', build: 'slim',
    clips: {
      idle: { clip: 'bishop_idle' }, float: { clip: 'bishop_idle', move: 'bishop_walk' }, windup: { clip: 'bishop_idle' }, blink: { clip: 'bishop_blink' },
      takeoff: { clip: 'bishop_takeoff' }, fly: { clip: 'bishop_fly' }, land: { clip: 'bishop_land' }, enraged: { clip: 'bishop_enraged' },
      dazed: { clip: 'bishop_dazed' }, confused: { clip: 'bishop_dazed', move: 'bishop_dazed' }, flinch: { clip: 'bishop_flinch' }, broken: { clip: 'bishop_broken' }, abused: { clip: 'bishop_broken' }, dead: { clip: 'bishop_death' }
    },
    attacks: { bless: { clip: 'bishop_cast', rest: 0.5 }, hex: { clip: 'bishop_hex', rest: 0.5 }, bolt: { clip: 'bishop_bolt', rest: 0.45 }, blink: { clip: 'bishop_blink', contact: 1 } } }
};
