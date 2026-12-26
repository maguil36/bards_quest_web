// fraymotifs.js: the five fraymotifs and the Extend button. Numbers only; the behaviour lives in sim/motifs/.
// The order here is the order of motif1..motif5. Spec: docs/game-black-king.md section 7.

// Countdown length when neither the data nor the page sets one. The page reports each track's length in world.motifDurations.
export const DEFAULT_DURATION = 30;

// duration: null means "the track's length" (world.motifDurations, else DEFAULT_DURATION). A number overrides it.
// goal: what the condition needs (Abuses, damage, dodges, weapons, depending on the motif).
export const FRAYMOTIFS = {
  // Fury Fugue: radius (m) of antagonize and the Rage gain; rageBase per second plus rageEach per enemy near;
  // the mass Abuse lasts abuseTime s, hits at hitTimes (fractions of it); a rook or bishop loses rookLoss of its max health.
  'fury-fugue': { name: 'Fury Fugue', duration: null, goal: 5, radius: 12, rageBase: 2, rageEach: 1.5, abuseTime: 2, hitTimes: [0.25, 0.5, 0.75], rookLoss: 0.5 },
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
  bladeMax: 3,          // longest one blade session, while Abuse is held
  cooldown: 1.5,        // after a blade session, Abuse does nothing for this long
  enemySlow: 0.08,      // enemy and projectile time scale in blade mode
  clockSlow: 0.35,      // countdown clock speed in blade mode
  defaultAngle: 45,     // the plane's tilt when a blade session starts, and for a tap
  aimRate: 180,         // degrees per second that left and right turn the tilt
  cutHeight: 1.2,       // height above her feet of the cut plane's origin
  cutRange: 5,          // a cut reaches enemies this near her
  cutCone: 60,          // half-angle of the cut's reach around the look direction
  cutDamage: 40,        // times the rage damage factor
  cutInterval: 0.12,    // least time between two cuts
  slashRange: 40,       // the final slash reaches this far on any surface
  slashBossDamage: 250, // rook and bishop take this from the final slash, pawns die
  slashFreeze: 0.35,    // the cut bodies hold still this long before they come apart
  slashEnding: 1.2      // the ending after the final slash
};
