// poser.js: decides which clips Alexis plays each frame. The base clip moves the whole body. An overlay moves only the
// upper body, so she can walk while aiming or guarding and swat shots without breaking her stride. Attack clips come
// from events (render/actors.js setOverride) and win over everything here. Standing about (stand): her idle, now and then
// a fidget with her weapon, and the slump while her Rage drains away (data/visuals.js IDLE).
import { CLIP_NAMES, IDLE } from '../data/visuals.js';

const STILL = 0.7;       // m/s: slower than this she stands
// Rage: over the second she moves in anger (the fierce clips, anims/weapons/gaits.js), until it falls under the first.
const FIERCE = [44, 50];
const DRIVE = 0.55;      // s: a sprint starts low and pushing, like out of the blocks, then she comes up into her stride
export const BLADE_REST = 270;  // degrees, as the blade's line counts them: the axe starts on her right
const LEG_TURN = 1.35;   // rad: the legs turn at most this far from the chest; past it she walks backwards

const BLADE_TURN = 540, BLADE_RUSH = 1800;   // degrees a second her axe goes round at most: to the line, and to where a cut begins

// The line she cuts along has two ends. This is the one her axe is nearer to (vis.bladeAt), within half a turn of it.
export function bladeEnd(at, angle) {
  const off = (((angle - at) % 180) + 180) % 180;
  return at + (off > 90 ? off - 180 : off);
}

export function createPoser(clips) {
  const own = (w, name) => (clips[`${w}_${name}`] ? `${w}_${name}` : null);
  const pick = (w, name, old) => (mood && own(w, 'fierce' + name[0].toUpperCase() + name.slice(1)))
    || own(w, name) || (clips[name] ? name : CLIP_NAMES[old || name] || CLIP_NAMES.idle);

  // Above half Rage every stance and stride has an angry version.
  let mood = false;

  // Speed over the ground and how far its direction is off her facing (radians, to her left).
  function motion(ent, out) {
    const { vel, up, facing } = ent;
    const d = vel.x * up.x + vel.y * up.y + vel.z * up.z;
    const x = vel.x - up.x * d, y = vel.y - up.y * d, z = vel.z - up.z * d;
    out.up = d;
    out.speed = Math.sqrt(x * x + y * y + z * z);
    // left = up x facing
    const lx = up.y * facing.z - up.z * facing.y, ly = up.z * facing.x - up.x * facing.z, lz = up.x * facing.y - up.y * facing.x;
    out.angle = out.speed > 0.2 ? Math.atan2(x * lx + y * ly + z * lz, x * facing.x + y * facing.y + z * facing.z) : 0;
    return out;
  }

  // The dash for the way she goes, in quarters round her facing.
  function dodgeClip(ent) {
    const a = motion(ent, M).angle, way = Math.abs(a) < Math.PI / 4 ? 'Ahead' : Math.abs(a) > Math.PI * 0.75 ? 'Back' : a < 0 ? 'Right' : '';
    return CLIP_NAMES.dodge + way;
  }

  // The charge clip of the move she is holding.
  const chargeClip = (ent) => own(ent.weapon, `${ent.attack.key}_charge`) || own(ent.weapon, 'charge');

  // { base, over, gait }: clip names. gait: the base clip's legs follow the ground.
  function choose(ent, m, sprint) {
    const w = ent.weapon, moving = ent.grounded && m.speed > STILL;
    const charging = ent.state === 'attack' && ent.attack && ent.attack.charging;
    if (charging) {
      const c = chargeClip(ent);
      if (c) return moving ? { base: pick(w, 'walk', 'run'), over: c, gait: true } : { base: c, over: null };
    }
    switch (ent.state) {
      case 'dead': return { base: CLIP_NAMES.dead };
      case 'hurt': return { base: pick(w, 'hurt') };
      case 'dodge': return { base: dodgeClip(ent) };
      // Blade mode holds the attack state with no attack.
      case 'attack': return { base: ent.attack ? pick(w, 'idle') : 'annihilate_stance' };
      case 'abuse': return { base: pick(w, 'idle') };
      default: break;
    }
    if (ent.flying) return { base: m.speed > 6 ? 'fly_fast' : m.speed > 0.6 ? 'fly_move' : 'fly_idle' };
    const guard = ent.state === 'block';
    if (!ent.grounded) {
      if (ent.drifting) return { base: pick(w, 'drift', 'jump'), over: guard ? own(w, 'guard') : null };
      if (ent.gliding) return { base: pick(w, 'hover', 'fall') };
      if (guard) return { base: pick(w, 'hover', 'fall'), over: own(w, 'guard') };
      if (ent.ninja) return { base: pick(w, 'ninja', 'run') };
      return { base: m.up > 0 ? pick(w, 'jump') : pick(w, 'fall') };
    }
    if (guard) return moving ? { base: pick(w, 'walk', 'run'), over: own(w, 'guard'), gait: true } : { base: pick(w, 'guard', 'block') };
    if (!moving) return { base: pick(w, 'idle'), stand: !ent.taunt };
    return { base: ent.ninja && sprint < DRIVE && own(w, 'drive') || pick(w, ent.ninja ? 'ninja' : 'run', 'run'), gait: true };
  }

  const M = { speed: 0, angle: 0, up: 0 };
  const isDrain = (name) => /_drain$/.test(name || '');
  const isFidget = (name) => /fidget$/i.test(name || '');

  // Whatever she does starts the wait over.
  function rest(vis) { vis.still = 0; vis.fidget = null; vis.fidgetAt = IDLE.fidget; vis.draining = false; }

  // Standing about: her idle, now and then a fidget with the weapon, and the slump while her Rage leaves her.
  function stand(vis, ent, dt) {
    const w = ent.weapon;
    if (vis.stillWith !== w) { rest(vis); vis.stillWith = w; }
    vis.still += dt;
    vis.draining = !!ent.rageFading && vis.still >= IDLE.drain && !!own(w, 'drain');
    if (vis.draining) { vis.fidget = null; vis.fidgetAt = vis.still + IDLE.fidget; return own(w, 'drain'); }
    if (vis.fidget && vis.still >= vis.fidgetEnd) { vis.fidget = null; vis.fidgetAt = vis.still + IDLE.fidget; }
    if (!vis.fidget && vis.still >= vis.fidgetAt) {
      const name = pick(w, 'fidget');
      if (/fidget$/i.test(name)) { vis.fidget = name; vis.fidgetEnd = vis.still + clips[name].duration; }
    }
    return vis.fidget || pick(w, 'idle');
  }

  // Blade mode: the stance's time is the end of the line her axe is wound up at, and it sways a little as she breathes.
  // With a cut waiting (vis.bladeCut) the axe goes to where that begins, and actors.js starts it there.
  function wind(vis, angle, dt) {
    vis.bladeAt ??= BLADE_REST;
    vis.bladeFor = (vis.bladeFor || 0) + dt;
    const off = (vis.bladeCut ? vis.bladeFrom : bladeEnd(vis.bladeAt, angle)) - vis.bladeAt;
    const most = (vis.bladeCut ? BLADE_RUSH : BLADE_TURN) * dt;
    vis.bladeAt += Math.max(-most, Math.min(most, vis.bladeCut ? off : off * Math.min(1, dt * 16)));
    const at = (vis.bladeAt + (vis.bladeCut ? 0 : 3 * Math.sin(vis.bladeFor * 2.4))) / 360;
    vis.animator.seek((at - Math.floor(at)) * clips.annihilate_stance.duration, true);
  }

  // Called each frame while no override is playing. `vis` is the actor's visual. line: the blade's angle, in blade mode.
  function pose(vis, ent, dt, line) {
    if ((ent.rage || 0) > FIERCE[1]) mood = true; else if ((ent.rage || 0) < FIERCE[0]) mood = false;
    vis.sprint = ent.ninja ? (vis.sprint || 0) + dt : 0;
    const A = vis.animator, m = motion(ent, M), c = choose(ent, m, vis.sprint);
    if (c.stand) c.base = stand(vis, ent, dt); else rest(vis);
    const charging = ent.state === 'attack' && ent.attack && ent.attack.charging;
    if (vis.clip !== c.base) {
      const was = vis.clip;
      vis.clip = c.base;
      const clip = clips[c.base];
      // A drawn bow holds its last frame, and the draw takes as long as the charge does.
      const held = charging && !c.over && !clip.loop;
      const step = !!(clip && clip.speed && A.current && A.current.speed);   // from one pace to another
      // Standing about: the slump and the fidgets have their own blends. Leaving for a move or an attack keeps 0.12.
      let fade = step ? 0.24 : 0.12;
      if (c.stand && (isDrain(c.base) || isDrain(was))) fade = IDLE.blend;
      else if (c.stand && (isFidget(c.base) || isFidget(was))) fade = 0.25;
      else if (c.base === 'annihilate_stance' && /^annihilate_cut/.test(was)) fade = 0.05;   // it goes on where the cut ended
      if (clip) A.play(clip, { fade, sync: step, duration: held ? ent.attack.def.charge.full : undefined });
      if (held || (charging && !c.over)) A.seek(vis.chargeAt || 0, true);
    }
    const over = c.over ? clips[c.over] : null;
    if (over && A.overClip !== over && !vis.overUntil) {
      A.playOver(over, { fade: 0.1, hold: !over.loop, duration: charging && !over.loop ? ent.attack.def.charge.full : undefined });
      if (charging) A.seekOver(vis.chargeAt || 0);
    } else if (!over && A.overClip && !vis.overUntil) A.stopOver(0.1);

    // The wind-up spin speeds up as the charge fills.
    const rate = charging ? 1 + 1.2 * (ent.attack.charge || 0) : 1;
    vis.chargeAt = charging ? (vis.chargeAt || 0) + dt * rate : 0;
    if (over) A.setOverSpeed(rate);

    let yaw = 0, speed = charging && !c.over ? rate : 1;
    const base = clips[c.base];
    if (c.gait && base) {
      let a = m.angle, back = 1;
      if (Math.abs(a) > LEG_TURN + 0.3) { a -= Math.sign(a) * Math.PI; back = -1; }
      yaw = Math.max(-LEG_TURN, Math.min(LEG_TURN, a));
      if (base.speed) speed = back * Math.max(0.55, Math.min(1.7, m.speed / base.speed));
    }
    if (c.base === 'annihilate_stance') { wind(vis, line ?? BLADE_REST, dt); speed = 0; } else { vis.bladeAt = BLADE_REST; vis.bladeFor = 0; }
    A.speed = speed;
    A.legYaw += (yaw - A.legYaw) * Math.min(1, dt * 14);
    if (Math.abs(A.legYaw) < 0.002) A.legYaw = 0;
  }

  // A reaction on top of what she is doing: the upper body only while she moves, else the whole body.
  // Returns the clip's name when the caller must play it as an override.
  function react(vis, ent, name, seconds, worldTime) {
    const clip = clips[name];
    if (!clip || !vis.animator) return null;
    const m = motion(ent, M);
    if ((ent.grounded && m.speed > STILL) || ent.ninja || !ent.grounded) {
      vis.animator.playOver(clip, { duration: seconds, fade: 0.05 });
      vis.overUntil = worldTime + seconds;
      return null;
    }
    return name;
  }

  return { pose, react, pick, own, rest, dodgeClip };
}
