// fraymotifs.js: the five fraymotifs and the Extend button. Numbers only; the behaviour lives in sim/motifs/.
// The order here is the order of motif1..motif5. Spec: docs/game-black-king.md section 7.

// Countdown length when neither the data nor the page sets one. The page reports each track's length in world.motifDurations.
export const DEFAULT_DURATION = 30;

// duration: null means "the track's length" (world.motifDurations, else DEFAULT_DURATION). A number overrides it.
// goal: what the condition needs (Abuses, damage, dodges, weapons, depending on the motif).
export const FRAYMOTIFS = {
  // Fury Fugue: radius (m) of antagonize and the Rage gain; rageBase per second plus rageEach per enemy near;
  // the mass Abuse lasts abuseTime s, hits at hitTimes (fractions of it); a rook or bishop loses rookLoss of its max health.
  'fury-fugue': { name: 'Fury Fugue', duration: null, goal: 5, radius: 12, rageBase: 2, rageEach: 1.5, rookLoss: 0.5 },
  'tempest-tonic': { name: 'Tempest Tonic', duration: null, goal: 1, lastWindow: 5, slow: 0.2, endingTime: 10 },
  // Vengeful Vibrato: the special swings the victim through a circle of `radius` m for swingTime s, 300 damage to the
  // victim at the end; each enemy it touches takes touchDamage once and is launched (touchKnock, touchLift).
  'vengeful-vibrato': { name: 'Vengeful Vibrato', duration: null, goal: 150, radius: 6, swingTime: 1.5, swingHeight: 1.1, victimDamage: 300, touchDamage: 60, touchKnock: 6, touchLift: 5, touchGap: 0.3 },
  'raucous-ritardando': { name: 'Raucous Ritardando', duration: null, goal: 600 },
  'discordant-crescendo': { name: 'Discordant Crescendo', duration: null, goal: 7, perWeapon: 60, rageTime: 15, rageDamage: 2, rageTaken: 0.5, swapStartup: 0.5 }
};

// Extend: costs Rage, adds seconds to the countdown, or to the ending once it has begun.
export const EXTEND = { cost: 25, countdown: 5, ending: 3 };

// Raucous Ritardando (sim/motifs/raucous-ritardando.js). Times in seconds, angles in degrees, lengths in metres.
export const RITARDANDO = {
  bladeCost: 10,        // Rage every Annihilate press takes, the final slash too; with less she cannot
  bladeDrain: 10,       // Rage a second while the blade is out; at 0 it is put away
  enemySlow: 0.08,      // enemy and projectile time scale in blade mode
  clockSlow: 0.35,      // countdown clock speed in blade mode
  levelAngle: 90,       // the line's tilt when the blade comes out: 0 is upright, 90 level
  stickOut: 0.7,        // the blade stick pushed this far out turns the line
  stickCut: 0.2,        // and back to this far from the middle, or across it, it cuts
  levelAfter: 0.3,      // s with the stick let go until the line is level again
  tapTime: 0.2,         // s: let go sooner than this is a tap: one level cut
  cutHeight: 1.2,       // height above her feet of the cut plane's origin
  cutRange: 6,          // a cut reaches enemies this near her
  cutCone: 80,          // half-angle of the cut's reach around the look direction: nearly everyone the line is drawn across
  cutDamage: 20,        // times the rage damage factor; only a rook or bishop that is not broken takes it
  cutInterval: 0.12,    // least time between two cuts
  slashRange: 40,       // the final slash reaches this far on any surface
  slashBossDamage: 250, // rook and bishop take this from the final slash, pawns die
  slashDraw: 0.75,      // she draws, and everything stands still
  slashFreeze: 1.5,     // the cut bodies hold still this long before they all come apart together
  slashFall: 1.9,       // the ending after that
  slashSlow: 0.3,       // the speed of the world while they come apart, for the first slashSlowFor s
  slashSlowFor: 0.6
};
