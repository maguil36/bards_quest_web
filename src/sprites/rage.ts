// Rage aspect: the POV character's strife portfolio (Homestuck strife specibi). One strife card per weapon kind
// (abstratus), each holding the weapons of that kind; one weapon is PRIMARY (the one the character starts a strife with).
// Two kinds of picture, both under public/images/rage/:
//   <Kind>kind.webp      black kind silhouette, shown in a strife card's window (the card stands for the kind)
//   weapons/<id>.webp    colour art of one actual weapon
// On pages that embed the Switch game the portfolio comes live from the game instead (GameStrifeBridge.astro), and
// dragging a weapon onto PRIMARY changes the game's weapon. The eight game characters match the game's starting decks.

export interface StrifeWeapon {
  id: string;     // weapons/<id>.webp
  name: string;
}

export interface StrifeCard {
  kind: string;   // abstratus word: 'axe' shows as "axekind"
  weapons: StrifeWeapon[];
}

export interface RageStrifeConfig {
  type: 'strife';
  cards?: StrifeCard[];   // overrides the POV's portfolio from characterStrife
  primary?: string;       // weapon id; default: the first weapon
}

export const STRIFE_CARD_IMAGE = '/images/rage/Strifecard.webp';

export const kindIconPaths: Record<string, string> = {
  axe: '/images/rage/Axekind.webp',
  ballandchain: '/images/rage/Ballandchainkind.webp',
  blade: '/images/rage/Bladekind.webp',
  bow: '/images/rage/Bowkind.webp',
  crossbow: '/images/rage/Crossbowkind.webp',
  disc: '/images/rage/Disckind.webp',
  fist: '/images/rage/Fistkind.webp',
  hammer: '/images/rage/Hammerkind.webp',
  knife: '/images/rage/Knifekind.webp',
  mace: '/images/rage/Macekind.webp',
  polearm: '/images/rage/Polearmkind.webp',
  rifle: '/images/rage/Riflekind.webp',
  rpg: '/images/rage/Rpgkind.webp',
  staff: '/images/rage/Staffkind.webp',
  whip: '/images/rage/Whipkind.webp'
};

const card = (kind: string, id: string, name: string): StrifeCard => ({ kind, weapons: [{ id, name }] });

const SWORD = card('blade', 'sword', 'Sword');
const HAMMER = card('hammer', 'hammer', 'Hammer');
const SPEAR = card('polearm', 'spear', 'Spear');
const BOW = card('bow', 'bow', 'Bow');
const AXE = card('axe', 'axe', 'Axe');
const MACE = card('mace', 'mace', 'Mace');
const STAFF = card('staff', 'staff', 'Staff');
const DAGGER = card('knife', 'dagger', 'Dagger');

// Each character's strife portfolio (lowercase names, as in SpriteConfig's pov).
export const characterStrife: Record<string, StrifeCard[]> = {
  // The Switch game's characters (DEFAULT_WEAPONS in public/games/switch/battle/battleCombatData.js)
  alexis: [card('whip', 'whip', 'Whip'), card('rpg', 'rpg', 'RPG')],
  austine: [card('crossbow', 'crossbow', 'Crossbow')],
  chloe: [card('knife', 'dualKnife', 'Dual Knife')],
  isabela: [AXE],
  nicholas: [card('rifle', 'rifle', 'Rifle')],
  opal: [card('polearm', 'polearm', 'Polearm')],
  tyson: [card('ballandchain', 'ballAndChain', 'Ball and Chain')],
  victor: [card('disc', 'glitchDisc', 'Glitch Disc')],
  // Comic-only characters
  alice: [SWORD],
  audrey: [HAMMER],
  clayton: [SPEAR],
  irene: [BOW],
  nix: [AXE],
  nix2: [MACE],
  octavian: [STAFF],
  trenton: [DAGGER],
  vettia: [SWORD],
  okwos: [HAMMER],
  gwenhas: [SPEAR],
  dhesas: [BOW],
  redacted: [SWORD]
};

export const rageSprite: RageStrifeConfig = { type: 'strife' };

// rage: createRageConfig()                        the POV's portfolio
// rage: createRageConfig([{ kind: 'axe', weapons: [...] }], 'chainAxe')   a custom portfolio and primary weapon
export function createRageConfig(cards?: StrifeCard[], primary?: string): RageStrifeConfig {
  return { type: 'strife', cards, primary };
}
