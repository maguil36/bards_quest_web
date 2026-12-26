// enemyLook.js: how each enemy type looks. `clips` maps a sim state to { clip, move? }; a state missing here uses
// ENEMY_CLIPS in visuals.js. `move` replaces the clip while the enemy is moving, `enraged` while moving antagonized.
// `attacks` maps the attack or spell named by a windup event to one clip for the whole attack. `contact` is the point
// in the clip (0..1) that must land when the windup ends.
export const ENEMY_LOOK = {
  pawn: { color: 0xe8e2d0, weapon: 'pawnSword' },
  shieldPawn: {
    color: 0x9aa7b8, weapon: 'pawnSword', offhand: 'shield',
    clips: { circle: { clip: 'shield_block', move: 'shield_walk' }, advance: { clip: 'shield_walk' }, stagger: { clip: 'shield_break' } },
    // Once the shield is gone it moves like a sword pawn.
    brokenClips: { stagger: { clip: 'shield_break' } }
  },
  rangedPawn: {
    color: 0x6ec3c9, weapon: 'blaster',
    clips: { circle: { clip: 'ranged_aim', move: 'ranged_run' }, windup: { clip: 'ranged_aim' }, strike: { clip: 'ranged_shoot' } }
  },
  rook: { color: 0x7d6a58, weapon: 'club', build: 'heavy',
    clips: {
      idle: { clip: 'rook_idle' }, walk: { clip: 'rook_idle', move: 'rook_walk', enraged: 'rook_run' }, windup: { clip: 'rook_idle' },
      strike: { clip: 'rook_idle' }, recover: { clip: 'rook_idle' }, charge: { clip: 'rook_charge' }, stagger: { clip: 'rook_stagger' },
      flinch: { clip: 'rook_stagger' }, broken: { clip: 'rook_stagger' }, abused: { clip: 'rook_stagger' }, dead: { clip: 'rook_death' }
    },
    attacks: { slam: { clip: 'rook_slam', contact: 0.5 }, sweep: { clip: 'rook_sweep', contact: 0.42 }, charge: { clip: 'rook_idle', contact: 1 } } },
  bishop: { color: 0x8f6fc4, weapon: 'staff', build: 'slim',
    clips: {
      idle: { clip: 'bishop_float' }, float: { clip: 'bishop_float' }, windup: { clip: 'bishop_float' }, blink: { clip: 'bishop_blink' },
      flinch: { clip: 'bishop_broken' }, broken: { clip: 'bishop_broken' }, abused: { clip: 'bishop_broken' }, dead: { clip: 'bishop_death' }
    },
    attacks: { bless: { clip: 'bishop_cast', contact: 0.5 }, hex: { clip: 'bishop_hex', contact: 0.5 }, bolt: { clip: 'bishop_bolt', contact: 0.5 }, blink: { clip: 'bishop_blink', contact: 1 } } }
};
