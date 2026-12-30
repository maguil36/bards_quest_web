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
  quake: 0.5, statueBreak: 0.4, hillMove: 0.3, fugueCoil: 0.3, fuguePop: 1, fugueFling: 0.7, fugueSmash: 1, fugueFall: 0.7, slashFall: 0.8 };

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
  slowFrameMs: 19, fastFrameMs: 17, scaleMin: 0.5, scaleMax: 1,
  scaleStep: 0.05, downCooldown: 1.0, upCooldown: 2.5, sampleFrames: 30, maxSteps: 5,
  cpuShare: 0.7   // the resolution drops only while the frame's own work is under this share of the interval
};

export const EFFECTS = {
  sparkCapacity: 320, dustCapacity: 120, smokeCapacity: 120, ringPool: 12, burstPool: 3, starPool: 48, inkPool: 16,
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

// Standing about (render/poser.js), in seconds. fidget: doing nothing this long, she fidgets with her weapon, and again this long
// after each one. drain: standing this long while her Rage fades (player.rageFading: no fight for a while), she slumps as it leaves her.
// blend: in and out of the slump.
export const IDLE = { fidget: 6, drain: 2, blend: 0.5 };
