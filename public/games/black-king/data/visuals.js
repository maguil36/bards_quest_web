// visuals.js: colours, camera, budget and clip names for the renderer. Edit here, not in render/.
// The renderer reads these at use time.

// ribbon: the swing trail. life (s of world time), base (0 grip to 1 tip: where the near edge sits),
// hot (white on the leading edge), taper (how far the near edge pulls in as it ages), style (blade | line | smear).
export const WEAPON_VISUALS = {
  whip: { color: 0xd9487a, radius: 3.0, ribbon: { life: 0.12, base: 0.5, hot: 1, taper: 0.9, style: 'line', crack: true } },
  polearm: { color: 0x7fb7ff, radius: 3.2, ribbon: { life: 0.2, base: 0.66, hot: 0.8, taper: 0.7, style: 'blade' } },
  dualKnife: { color: 0xf5f0a0, radius: 1.8, ribbon: { life: 0.1, base: 0.5, hot: 1, taper: 0.8, style: 'blade' } },
  rpg: { color: 0xff8a3d, radius: 2.6 },
  bow: { color: 0x8fe39a, radius: 2.2 },
  ballAndChain: { color: 0xb08cff, radius: 3.4, ribbon: { life: 0.14, base: 0.5, hot: 0.6, taper: 0.5, style: 'smear' } },
  axe: { color: 0xffd34d, radius: 2.8, ribbon: { life: 0.16, base: 0.5, hot: 0.7, taper: 0.4, style: 'blade' } },
  // Her bare hands: the trail follows both fists, or both boots in the moves of `kicks`.
  hand: { color: 0xffe9c9, radius: 1.6, ribbon: { life: 0.1, base: 0.5, hot: 1, taper: 0.8, style: 'limb', kicks: ['H1', 'H3', 'A2', 'A3', 'RS', 'AD', 'FL', 'X1', 'Z1'] } }
};

// Enemy figures by distance from the camera (render/figureView.js), in metres. An enemy taller than a pawn counts as
// its distance times 1.7 / its height.
export const FIGURES = {
  mid: 15,    // past this: the body drops to 5-sided rings (612 triangles, from 972)
  far: 30,    // past this: the body drops to 4-sided rings and fewer joints (324 triangles)
  half: 32,   // past this: the figure is posed every second frame; it still moves every frame
};

export const PLAYER_COLOR = 0x2a2f4a;

export const COLORS = {
  inkOutline: 0x1a1224,
  brokenOutline: 0xb35cff,
  brokenPale: 0xf3d9ff,
  antagonized: 0xff3b3b,
  invincible: 0xffd34d,
  skyTop: 0x4aaef0,
  skyHorizon: 0xfbeed6,
  sun: 0xfff1d0,
  fog: 0xfbeed6,
  edgeGlow: 0xffe08a,
  cloudLit: 0xffffff,
  cloudShade: 0xb9d4f5,
  cloudLavender: 0xd5c8ef,
  spiro: 0xffd76a,
  petal: 0xffb8d8,
  mote: 0xffe9a0,
  tileWhite: 0xf1ede3,
  tileBlack: 0x14151c,
  veinOnWhite: 0x9a96a4,
  veinOnBlack: 0x8f93a8,
  inlayGold: 0xffd45a,
  inlayHi: 0xfff4b8,
  wallPanel: 0xffe39a,
  castleGold: 0xffd76a,
  castleDark: 0x4b2f6b,
  castleBlack: 0x221a2e,
  statueWhite: 0xe9e4d6,
  statueBlack: 0x2b2838,
  terrainA: 0xf0ece0,
  terrainB: 0x2a2c38,
  waterA: 0x7fd6f0,
  waterB: 0x3d9fd6,
  trunk: 0x9a7452,
  crownA: 0x7fc46e,
  crownB: 0xd9c46a,
  pennantGold: 0xffd76a,
  pennantPurple: 0x7a4cc0,
  kerb: 0xf7f3ea,
  emblemGold: 0xffd45a,
  smoke: 0xd9d4cc,
  cutMark: 0xff4fd8
};

export const CAMERA = {
  distance: 6.5, height: 1.4, pitch: 0.28, minPitch: -1.1, maxPitch: 0.9, floor: 0.35,   // floor: m the view stays above the ground, by moving in
  fov: 55, near: 0.1, far: 900, lag: 9,
  pullMaxExtra: 3.5, pullEnemies: 12, pullRadius: 12,
  lockYawRate: 6, shakeMax: 0.45, shakeDecay: 2.6,
  // Blade mode (Raucous Ritardando): the view tilts to nearly level, so a level cut goes through bodies and not into the
  // floor. bladeEase is the s it takes to get there.
  bladePitch: 0.06, bladeEase: 0.3
};

// Impulse per event for the camera shake (0..1, scaled by CAMERA.shakeMax).
export const SHAKE = { heavyHit: 0.35, hit: 0.1, playerHurt: 0.3, explosion: 0.6, abuseHit: 0.4, land: 0.12, parry: 0.2, shock: 0.45,
  quake: 0.5, statueBreak: 0.4, hillMove: 0.3, fugueRip: 0.7, fugueLash: 0.2, fugueCrack: 0.5, fugueBurst: 1, motifStart: 0.6, motifArmed: 0.4, fugueFling: 0.7, fugueSmash: 1, fugueFall: 0.7, slashBlast: 1, vibratoCatch: 0.5, vibratoBurst: 1, vibratoCrash: 1, rageBurst: 1 };

// The colours of each fraymotif (render/motifFx.js and the effects of its own): main, the one it burns in, and its dark.
export const MOTIF_LOOK = {
  'fury-fugue': { main: 0xff3a24, hot: 0xffc93a, dark: 0x2a0406 },
  'tempest-tonic': { main: 0x3f8cff, hot: 0xc4ecff, dark: 0x06122e },
  'vengeful-vibrato': { main: 0x8a3cff, hot: 0xe6ccff, dark: 0x14062e },
  'raucous-ritardando': { main: 0xff4fd8, hot: 0xffd6f6, dark: 0x240420 },
  'discordant-crescendo': { main: 0xff2fb0, hot: 0xffb13a, dark: 0x26041c }
};

// What a fraymotif does to the whole world while it plays (render/worldFx.js draws it over the picture, under the effects, so
// those keep their colours). ramp: everything becomes a shade of low, mid, high, by how bright it was. mute: the share of grey.
// tint: each colour times this. blade: the same while the blade is out. bodies: how much of the look the characters and the
// effects take (0 to 1); the scenery always takes all of it, so at 0 only the scenery changes.
// Tempest Tonic has none: its world changes by the rain (render/tempestFx.js).
export const WORLD_LOOK = {
  'fury-fugue': { ramp: 0.57, low: [0.06, 0.01, 0.02], mid: [0.42, 0.05, 0.05], high: [0.75, 0.22, 0.17], bodies: 0.35 },
  'vengeful-vibrato': { mute: 0.25, tint: [0.98, 0.8, 0.48] },
  'raucous-ritardando': { mute: 0.62, tint: [0.94, 0.94, 0.95], blade: { mute: 0.85, tint: [0.76, 0.75, 0.8] } },
  'discordant-crescendo': { ramp: 0.8, low: [0.05, 0.01, 0.12], mid: [0.23, 0.085, 0.43], high: [0.5, 0.31, 0.76], bodies: 0 }
};
export const WORLD_FADE = { rise: 0.7, fall: 0.6 };   // s it takes to come and to go

// Alexis's clip names in anims/index.js.
export const CLIP_NAMES = {
  idle: 'idle', run: 'run', jump: 'jump', airJump: 'airJump', fall: 'fall', land: 'land', hurt: 'hurt', block: 'block',
  parry: 'parry', dodge: 'dodge', dead: 'death', taunt: 'taunt', heal: 'heal'
};

// Enemy state -> clip. `move` replaces the state's clip while the enemy is moving. A list of clips: one is picked at random
// each time the state starts (each hit of a flinch counts). `landed`: after a launch, from the moment it is on the floor.
export const ENEMY_CLIPS = {
  idle: { clip: ['pawn_idle', 'pawn_idle2'], move: 'pawn_stalk' }, circle: { clip: ['pawn_idle', 'pawn_idle2'], move: 'pawn_stalk' },
  advance: { clip: 'pawn_idle', move: 'pawn_run' }, windup: { clip: 'pawn_idle' }, strike: { clip: 'pawn_idle' }, recover: { clip: 'pawn_idle' },
  flinch: { clip: ['pawn_flinch', 'pawn_flinch2', 'pawn_flinch3'] }, launched: { clip: ['pawn_launched', 'pawn_launched2'], landed: 'pawn_getUp' },
  scared: { clip: 'pawn_scaredHop' }, flee: { clip: ['pawn_flee', 'pawn_flee2'] }, regroup: { clip: 'pawn_regroup', move: 'pawn_run' },
  towed: { clip: 'pawn_towed' }, rally: { clip: 'pawn_rally' }, enraged: { clip: 'pawn_enraged' }, dazed: { clip: 'pawn_dazed' },
  confused: { clip: 'pawn_dazed', move: 'pawn_dazed' },
  broken: { clip: ['pawn_broken', 'pawn_broken2'] }, abused: { clip: 'pawn_broken' }, dead: { clip: ['pawn_death', 'pawn_death2', 'pawn_death3'] }
};

export const BUDGET = {
  // Resolution: a window of sampleFrames frames. A frame is missed when it takes missedBy times the screen's beat. Down a step
  // when more than missedDown of the window is missed and the work is under cpuShare of the interval; up when at most
  // missedUp is missed (one frame of the window). beatMin: ms, the fastest beat worth a blurrier picture (about 120 Hz).
  // fastScreenMin: the floor on a screen faster than 60 Hz. regret: a step up taken back this soon
  // doubles the wait (up to upCooldownMax) before the next one.
  scaleMin: 0.5, scaleMax: 1, fastScreenMin: 0.75, scaleStep: 0.1,
  sampleFrames: 45, beatMin: 8, missedBy: 1.3, missedDown: 0.1, missedUp: 0.03, cpuShare: 0.7,
  downCooldown: 1.0, upCooldown: 2.5, upCooldownMax: 60, regret: 10, maxSteps: 5
};

export const EFFECTS = {
  sparkCapacity: 900, dustCapacity: 260, smokeCapacity: 120, ringPool: 12, burstPool: 3, starPool: 48, inkPool: 16,
  damageNumberPool: 12, projCapacity: 24,
  ribbonSteps: [0.95, 0.55, 0.22] // comic two-step alpha for swing ribbons: solid, half, faint
};

// Sky: colour stops are read when the dome is built. Sky banks drift (rad/s). Arena clouds sit around the battlefield.
export const SKY = {
  zenith: 0x1d4fb0, top: 0x4aaef0, horizon: 0xfbeed6, bottom: 0xfbe6c0,
  sunDir: [-0.5, 0.42, 0.75],
  // Clouds: how many, how far out, the band their flat bottoms sit in, width (metres), drift, and haze (0..1 toward the horizon).
  banksFar: { count: 17, radius: 400, low: 6, high: 60, size: 190, speed: 0.002, haze: 0.42 },
  banksNear: { count: 11, radius: 320, low: 50, high: 150, size: 170, speed: 0.005, haze: 0.12 },
  arenaClouds: { count: 9, rMin: 170, rMax: 215, low: 42, high: 92, size: 78 },
  visionCount: 6, visionSize: 0.26, visionPeriod: 8,   // visionSize: share of the cloud's width
  gateRadius: 230, gateHeight: 210, gateOpacity: 0.22, gateSpin: 0.0025
};

// Scenery (render/skaia): maxError is the pixels a coarser level may be off by. pictureFrom and pictureBack are metres
// from the eye at which a castle or giant piece becomes a picture, and turns back into 3D. pictureError is the pixels a
// picture may drift before it is taken again. picturesPerFrame is how many pictures are taken in one frame.
export const SCENERY = { maxError: 1.5, pictureFrom: 100, pictureBack: 92, pictureError: 1.5, picturesPerFrame: 1 };

// Floor: the chessboard's square, the gold inlay, the emblem in the middle and the kerb (metres). gloss: how much the
// polish mirrors the sky, 0 to 1.
export const FLOOR = {
  tile: 4, inlayWidth: 0.07,
  emblemSize: 24, emblemOpacity: 0.8, gloss: 1, kerbHeight: 0.3, kerbWidth: 1.0
};

// Walls and ceiling: seen up to fadeFar metres from the focus point; opacity at rest and while she is on one.
export const WALLS = { fadeFar: 8, idleAlpha: 0.02, activeAlpha: 0.5 };

// Light motes drifting through the arena.
export const PETALS = { speed: 0.5, drift: 0.2, size: 0.35, spread: 90, height: 28, count: 90 };

// Projectile looks, one InstancedMesh per type.
export const PROJECTILE_VISUALS = {
  arrow: { color: 0xf2e6b0, length: 1.2 },
  rocket: { color: 0xff8a3d, length: 0.9 },
  blaster: { color: 0x7de8ff, length: 0.7 },
  spell: { color: 0xc77dff, length: 0.5 },
  hex: { color: 0x1fbf6b, length: 0.8 },
  shot: { color: 0xf2f2f2, length: 0.4 },
  card: { color: 0xff5a86 }   // drawn by render/cardFx.js
};

// Spell name -> cast colour. Unknown spells use the default.
export const SPELL_COLORS = { bolt: 0xc77dff, hex: 0x7dffb0, default: 0xffe066 };

// The sparkles that rise round an actor with a status on it (the bishop's blessing).
export const AURA_COLOR = 0xffffff;

// Her Rage as a storm that comes out of her (render/stormFx.js). It follows her damage factor beside the Rage bar: x1 at no
// Rage, x4 at full. from: the factor each part begins at and the one it is whole at. m and s.
export const STORM = {
  // follow: how much of her own way a cloud goes along with her.
  clouds: { from: [1.03, 2], count: 7, life: [3.2, 5], size: [0.24, 0.4], out: [0.18, 0.34], rise: [0.1, 0.28], swirl: 0.5, follow: 0.9, at: [0.9, 1.5], radius: 0.22 },
  // Rain that falls straight down out of her clouds. count: drops in the air at most. mm: how wide the finest is, how much wider
  // than that they are on average, and the widest. bold: how much wider than real they are drawn. start: m/s a drop leaves the
  // cloud with. blur: s the eye holds a picture, which makes the streak. ripe: a cloud rains from this share of its life until it
  // comes apart. under: it falls from this share of the cloud's radius round its middle. below: how far under her feet a drop
  // goes when there is no floor. splash: m, the ring where a big drop lands. splashTime: s it is there.
  rain: { from: [2.03, 3], count: 110, splashes: 40, mm: [1, 0.7, 4], bold: 3.2, start: 1.6, blur: 0.06, ripe: 0.2, under: 0.62, below: 5, splash: 0.05, splashTime: 0.2 },
  // A bolt goes from one of her clouds to her. from: her damage factor it starts at. gap: s between two groups of bolts, from none
  // to the most Rage. many: bolts in a group, from one to the most. at: m up her side where it strikes, from the lowest to the
  // highest. least: m from a cloud's middle to the point it strikes, at least, for that cloud to fire it. wide: its width, from
  // the least to the most Rage. life: s it is there.
  bolts: { from: [3.03, 4], gap: [3.8, 0.32], many: [1, 2], at: [0.55, 1.6], least: 0.4, wide: [0.03, 0.05], life: 0.22, hex: 0x7a1cff },
  // front: how much fainter a cloud between her and the camera is. near: m from the lens: gone, all there. close: m from the
  // camera to her: nearer than the first (she aims) there is no storm in the picture, from the second on all of it.
  front: 0.55, near: [1.2, 3], close: [3.4, 5.2],
  // How they look (render/stormLook.js). noise: points a side of the noise. steps: of the ray through a cloud. billow: how
  // small its billows are. ragged: how much the finer noise eats off its edges. dense: how little light gets through.
  // light, bright: the sun. slant: how far it stands from overhead. sky, under: the light from above and from below.
  // bolt: a cloud lit from inside by lightning. rain: the white its water is mixed with before something dark, by the share
  // `milk`. shade: how dark it is before something light. gleam: the light on it. water, curtain: how solid a streak and the
  // curtain of fine drops are.
  look: { noise: 32, steps: 14, billow: 0.46, ragged: 0.38, dense: 14, light: 0xac86ff, bright: 1.4, slant: 0.5, sky: 0x38208a, under: 0x0a0320, bolt: 0xd9b8ff, rain: 0xdcd8f4, milk: 0.5, shade: 0.7, gleam: 0xd6caff, water: 0.95, curtain: 0.58 }
};

// Standing about (render/poser.js), in seconds. fidget: doing nothing this long, she fidgets with her weapon, and again this long
// after each one. drain: standing this long while her Rage fades (player.rageFading: no fight for a while), she slumps as it leaves her.
// blend: in and out of the slump.
export const IDLE = { fidget: 6, drain: 2, blend: 0.5 };
