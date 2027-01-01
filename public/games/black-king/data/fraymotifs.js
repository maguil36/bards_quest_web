// fraymotifs.js: the five fraymotifs and the Extend button. Numbers only; the behaviour lives in sim/motifs/.
// The order here is the order of motif1..motif5. Spec: docs/game-black-king.md section 7.

// Countdown length when neither the data nor the page sets one. The page reports each track's length in world.motifDurations.
export const DEFAULT_DURATION = 30;

// duration: null means "the track's length" (world.motifDurations, else DEFAULT_DURATION). A number overrides it.
// goal: what the condition needs (Abuses, damage, dodges, weapons, depending on the motif).
// Meeting the goal is not the end of it: the ending waits for the finale, the last FINALE seconds of the countdown, and
// there she has to do it once more (one last Abuse, dodge, cut, swap). Too early does not count, and too late is a failure.
// rage: what the bar must hold for the motif to start at all. Tempest Tonic and Raucous Ritardando run on it: every dodge
// (TUNING.dodge.cost) and every Annihilate (RITARDANDO.bladeCost, bladeDrain) takes some.
// weapons: it is played with her weapons (the axe, or every one of them), so it cannot start with a card in her hands.
export const FINALE = 5;

export const FRAYMOTIFS = {
  // Fury Fugue: radius (m) of antagonize and the Rage gain; rageBase per second plus rageEach per enemy near;
  // the mass Abuse lasts abuseTime s, hits at hitTimes (fractions of it); a rook or bishop loses rookLoss of its max health.
  'fury-fugue': { name: 'Fury Fugue', duration: null, goal: 5, radius: 12, rageBase: 2, rageEach: 1.5, rookLoss: 0.5 },
  'tempest-tonic': { name: 'Tempest Tonic', duration: null, goal: 10, slow: 0.2, endingTime: 10, rage: 10 },
  // Vengeful Vibrato: its last counter is COUNTER, below.
  'vengeful-vibrato': { name: 'Vengeful Vibrato', duration: null, goal: 50 },
  'raucous-ritardando': { name: 'Raucous Ritardando', duration: null, goal: 600, rage: 10, weapons: true },
  // Discordant Crescendo: Rage Mode lasts rageTime s after its film (UNLOCK). In it her Rage is full and nothing takes any,
  // what it does for her is doubled (damage x rageDamage, and rageSpeed times the speed it adds), and anybody can be Abused.
  'discordant-crescendo': { name: 'Discordant Crescendo', duration: null, goal: 7, weapons: true, perWeapon: 60, rageTime: 15, rageDamage: 2, rageSpeed: 2, rageTaken: 0.5, swapStartup: 0.5 }
};

// Vengeful Vibrato's last counter (sim/motifs/vibratoCounter.js), s and m. catch: she stops the blow. hum: everything the
// blows left in the air runs into her weapon, and everybody within radius is lifted (high) and shakes. strike: she gives it
// back. The one she countered stands `hold` in front of her, and flies right across the map: `flight` s to the wall, along
// whichever way near its own has at least `room` m, `arc` m higher in the middle and `wall` m up where it hits. There it takes
// victimDamage. The others are hurt and thrown (damage, push, toss) as the blast reaches them at `speed` m/s.
// slow: the world's speed for the first slowFor s of the blow. after: from the blow to the end of the film.
export const COUNTER = {
  radius: 18, catch: 0.5, hum: 1.15, strike: 0.2, after: 3.5, hold: 1.5, high: [0.35, 1.5], shake: 0.06, speed: 34,
  room: 48, flight: 1.3, arc: 3, wall: 6, victimDamage: 300, damage: 60, push: 15, toss: 8, slow: 0.2, slowFor: 0.1
};

// How Rage Mode begins (sim/motifs/discordant-crescendo.js), s and m: she draws it all in and lifts off the floor, it bursts
// out of her and throws everybody back, she hangs there, and comes down. slow: the world's speed for the first slowFor s of the burst.
export const UNLOCK = { gather: 1.25, hang: 1.15, land: 0.3, after: 0.6, rise: 1.7, push: 11, knock: 13, lift: 6, damage: 10, slow: 0.3, slowFor: 0.3 };

// Extend: costs Rage, adds seconds to the countdown, or to the ending once it has begun.
export const EXTEND = { cost: 25, countdown: 5, ending: 3 };

// Raucous Ritardando (sim/motifs/raucous-ritardando.js). Times in seconds, angles in degrees, lengths in metres.
export const RITARDANDO = {
  bladeCost: 4,         // Rage every Annihilate press takes; with less she cannot
  bladeDrain: 7,        // Rage a second while the blade is out; at 0 it is put away
  enemySlow: 0.08,      // enemy and projectile time scale in blade mode
  clockSlow: 0.35,      // countdown clock speed in blade mode
  levelAngle: 90,       // the line's tilt when the blade comes out: 0 is upright, 90 level
  stickOut: 0.7,        // the blade stick pushed this far out turns the line
  stickCut: 0.2,        // and back to this far from the middle, or across it, it cuts
  levelAfter: 0.3,      // s with the stick let go until the line is level again
  tapTime: 0.2,         // s: let go sooner than this is a tap: one level cut
  cutHeight: 1.2,       // height above her feet of the cut plane's origin
  cutRange: 6,          // a cut reaches enemies this near her
  cutCone: 60,          // half-angle of the cut's reach around the look direction: what is in front of her, not beside her
  cutDamage: 20,        // times the rage damage factor; only a rook or bishop that is not broken takes it
  cutInterval: 0.12,    // least time between two cuts
  slashCone: 38,        // the final slash takes what is on the screen: this half-angle, seen from slashEye m behind her (where the
  slashEye: 5,          // camera is), and in front of her (cutCone). It has no range
  slashSlack: 4,        // degrees a body may be off its line and still be cut: far away, a line on the screen is wide
  slashBossDamage: 250, // rook and bishop take this from the final slash, pawns die
  slashDraw: 0.75,      // the last one she cut stands there, she winds up, and nothing else moves
  slashFly: 1.7,        // the blast of air off her blade runs out over the board this long, and cuts each one as it gets there:
  blastSpeed: 26,       // after t s it is blastSpeed * t + blastGrow * t * t m away from her
  blastGrow: 30,
  slashFall: 1.6,       // the ending after that
  slashSlow: 0.3,       // the speed of the world for the first slashSlowFor s of the blast
  slashSlowFor: 0.12
};
