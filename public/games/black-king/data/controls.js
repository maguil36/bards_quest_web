// controls.js: every control, in one table. This is the only file that names a key or a controller button. The input layer
// (input/bindings.js), the prompts on the screen, the combo icons and the Controls page all read it, so a control is added
// or moved here and nowhere else.
//
// CONTROLS, one row per button:
//   id      what texts call it: '{abuse}' in any text becomes its key (bindings.js fill)
//   row     the name on the Controls page. Controls with the same row share a line
//   kit     the part of data/kit.js it belongs to; switched off, the control is not there
//   press   the button names the sim reads (docs/game-black-king-contracts.md, "Input"). Default: [id]
//   move    [x, y] instead of press: a direction on the move stick
//   keys    KeyboardEvent.code of each key, or Mouse0 (left), Mouse1 (middle), Mouse2 (right)
//   pad     the controller button (standard mapping): 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Back, 9 Start, 11 right stick, 12-15 D-pad
//   fixed   true: the player cannot change it. 'pad': only its controller button is fixed
import { inKit } from './kit.js';

export const CONTROL_GROUPS = [
  { id: 'move', name: 'Move' },
  { id: 'fight', name: 'Fight' },
  { id: 'rage', name: 'Rage and fraymotifs' },
  { id: 'windows', name: 'Windows' }
];

export const CONTROLS = [
  { id: 'forward', group: 'move', row: 'Move', move: [0, 1], keys: ['KeyW'] },
  { id: 'left', group: 'move', row: 'Move', move: [-1, 0], keys: ['KeyA'] },
  { id: 'back', group: 'move', row: 'Move', move: [0, -1], keys: ['KeyS'] },
  { id: 'right', group: 'move', row: 'Move', move: [1, 0], keys: ['KeyD'] },
  { id: 'jump', group: 'move', row: 'Jump', keys: ['Space'], pad: 0 },
  { id: 'sprint', group: 'move', row: 'Sprint (hold, needs Rage)', press: ['ninja'], keys: [], pad: 7 },   // on a keyboard: a double-tapped direction (TRICKS)
  // B as well, for browsers that hide Shift (input/keyboard.js).
  { id: 'avenge', group: 'move', row: 'Slow a fall / dodge', keys: ['ShiftLeft', 'KeyB'], pad: 5 },

  { id: 'light', group: 'fight', row: 'Light attack', keys: ['Mouse0'], pad: 2 },
  { id: 'heavy', group: 'fight', row: 'Heavy attack', keys: ['Mouse2'], pad: 3 },
  { id: 'abuse', group: 'fight', row: 'Abuse', press: ['abuse', 'heal'], keys: ['KeyF'], pad: 1 },
  { id: 'item', group: 'fight', row: 'Sylladex', keys: ['KeyG'], pad: 4 },
  { id: 'lock', group: 'fight', row: 'Lock on', keys: ['Tab', 'Mouse1'], pad: 11 },

  { id: 'antagonize', group: 'rage', row: 'Antagonize', keys: ['KeyR'], pad: 12 },
  { id: 'invincible', group: 'rage', row: 'Invincible', keys: ['KeyV'], pad: 13, kit: 'invincible' },
  { id: 'anthem', group: 'rage', row: 'Anthem (hold)', keys: ['KeyZ'], pad: 14, fixed: 'pad' },
  { id: 'extend', group: 'rage', row: 'Longer fraymotif', keys: ['KeyX'], pad: 15 },

  // The two pages with a key of their own have no controller button: a pad reaches them from SETTINGS.
  { id: 'controls', group: 'windows', row: 'Controls', keys: ['KeyC'] },
  { id: 'deck', group: 'windows', row: 'Stats', keys: ['KeyE'], pad: 8 },
  { id: 'quests', group: 'windows', row: 'Quests', keys: ['KeyQ'] },
  { id: 'pause', group: 'windows', row: 'Settings', keys: ['Escape'], pad: 9, fixed: true }
].filter(inKit);

// What is done with a button rather than by one: a line of text each on the Controls page. `pad`: the controller's text, when it differs.
// A device with no text for a line does not show it (keys missing, or pad '').
export const TRICKS = [
  { group: 'move', name: 'Look', keys: 'Mouse', pad: 'Right stick' },
  { group: 'move', name: 'Move', pad: 'Left stick' },
  { group: 'move', name: 'Sprint', keys: 'Double-tap a direction and keep it held. Needs Rage', pad: '' },
  { group: 'move', name: 'Zero gravity', keys: 'Double-tap {jump} and hold. The same again stops her' },
  { group: 'move', name: 'Walls, ceiling', keys: 'Sprint into one to run up it. Hold {jump} to push off' },
  { group: 'fight', name: 'Parry', keys: 'Toward the attacker + {light}, on the red glint', pad: 'Stick toward the attacker + {light}, on the red glint' },
  { group: 'fight', name: 'Launch', keys: '{back} + {heavy}. Keep {heavy} held to go up too', pad: 'Stick back + {heavy}. Keep {heavy} held to go up too' },
  { group: 'fight', name: 'Swap weapon', keys: '1 to 7, or the wheel', pad: 'Tap LT, or hold it and push the right stick' },
  { group: 'fight', name: 'Bare hands', keys: '8, while a weapon is empty or thrown. Always with a card in her hands', pad: 'LT, while a weapon is empty or thrown. Always with a card in her hands' },
  { group: 'fight', name: 'Throw the axe', keys: 'Hold {heavy}, then let go. {abuse} beside it takes it back' },
  { group: 'fight', name: 'Take arrows', keys: '{abuse} beside them' },
  { group: 'fight', name: 'Take a card', keys: '{abuse} beside it' },
  { group: 'fight', name: 'Use a card', keys: '{item}: fetch one, then eat it or throw it. Hold to put it back' },
  { group: 'rage', name: 'Fraymotif', keys: 'Hold {anthem}, then 1 to 5', pad: 'Hold {anthem}, then A, B, X, Y or RB' },
  { group: 'rage', name: 'Dodge', keys: '{avenge}, while Tempest Tonic plays' },
  { group: 'rage', name: 'Annihilate', keys: 'Tap or hold {abuse}, while Raucous Ritardando plays' },
  { group: 'rage', name: 'Blade mode', keys: 'Mouse turns the line, a swing across cuts. The move keys look',
    pad: 'Right stick turns the line, let go to cut. Left stick looks' },
  { group: 'rage', name: 'Heal', keys: 'Hold {abuse} between waves' }
];
