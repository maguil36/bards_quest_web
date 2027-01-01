// clipMath.js: pure quaternion, key sampling and phase math. No three import, so Node tests can load it.
// Quaternions are plain arrays [x, y, z, w]. Euler angles are XYZ degrees, meaning R = Rx * Ry * Rz (three's XYZ order).

const DEG = Math.PI / 180;

const qIdent = () => [0, 0, 0, 1];

export function qMul(a, b) {
  const ax = a[0], ay = a[1], az = a[2], aw = a[3];
  const bx = b[0], by = b[1], bz = b[2], bw = b[3];
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

export function qConj(q) { return [-q[0], -q[1], -q[2], q[3]]; }

export function qNorm(q) {
  const l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}

export function qDot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; }

function qFromAxisAngle(axis, angleRad) {
  const l = Math.sqrt(axis[0] * axis[0] + axis[1] * axis[1] + axis[2] * axis[2]) || 1;
  const s = Math.sin(angleRad / 2) / l;
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angleRad / 2)];
}

// Euler XYZ degrees to quaternion: Rx * Ry * Rz.
export function eulerToQuat(rx, ry, rz) {
  const qx = qFromAxisAngle([1, 0, 0], rx * DEG);
  const qy = qFromAxisAngle([0, 1, 0], ry * DEG);
  const qz = qFromAxisAngle([0, 0, 1], rz * DEG);
  return qNorm(qMul(qMul(qx, qy), qz));
}

// Quaternion to Euler XYZ degrees (same convention as eulerToQuat, as three.js Euler.setFromRotationMatrix).
export function quatToEuler(q) {
  const [x, y, z, w] = qNorm(q);
  const m11 = 1 - 2 * (y * y + z * z);
  const m12 = 2 * (x * y - w * z);
  const m13 = 2 * (x * z + w * y);
  const m22 = 1 - 2 * (x * x + z * z);
  const m23 = 2 * (y * z - w * x);
  const m32 = 2 * (y * z + w * x);
  const m33 = 1 - 2 * (x * x + y * y);
  const ey = Math.asin(Math.max(-1, Math.min(1, m13)));
  let ex, ez;
  if (Math.abs(m13) < 0.9999999) {
    ex = Math.atan2(-m23, m33);
    ez = Math.atan2(-m12, m11);
  } else {
    ex = Math.atan2(m32, m22);
    ez = 0;
  }
  return [ex / DEG, ey / DEG, ez / DEG];
}

// Allocation-free slerp: out[oo..oo+3] = slerp(a[ao..], b[bo..], t). Inputs may alias out.
export function slerpInto(out, oo, a, ao, b, bo, t) {
  let cos = a[ao] * b[bo] + a[ao + 1] * b[bo + 1] + a[ao + 2] * b[bo + 2] + a[ao + 3] * b[bo + 3];
  let sg = 1;
  if (cos < 0) { cos = -cos; sg = -1; }
  let s0, s1;
  if (cos > 0.9995) { s0 = 1 - t; s1 = t * sg; }
  else {
    const th = Math.acos(cos), sn = Math.sin(th);
    s0 = Math.sin((1 - t) * th) / sn;
    s1 = (Math.sin(t * th) / sn) * sg;
  }
  const x = a[ao] * s0 + b[bo] * s1, y = a[ao + 1] * s0 + b[bo + 1] * s1;
  const z = a[ao + 2] * s0 + b[bo + 2] * s1, w = a[ao + 3] * s0 + b[bo + 3] * s1;
  const l = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
  out[oo] = x / l; out[oo + 1] = y / l;
  out[oo + 2] = z / l; out[oo + 3] = w / l;
  return out;
}

export function slerp(a, b, t) { return slerpInto([0, 0, 0, 1], 0, a, 0, b, 0, t); }

// Rotation taking unit-ish vector `from` onto `to` (minimal arc).
export function qFromTo(from, to) {
  const f = vNorm(from), t = vNorm(to);
  const d = f[0] * t[0] + f[1] * t[1] + f[2] * t[2];
  if (d > 0.999999) return qIdent();
  if (d < -0.999999) {
    // Opposite: turn 180 degrees about any axis perpendicular to `from`.
    let ax = [1, 0, 0];
    if (Math.abs(f[0]) > 0.9) ax = [0, 1, 0];
    const c = vNorm(vCross(f, ax));
    return [c[0], c[1], c[2], 0];
  }
  const c = vCross(f, t);
  return qNorm([c[0], c[1], c[2], 1 + d]);
}

// Twist about a direction, in degrees.
export function qTwist(dir, deg) { return qFromAxisAngle(vNorm(dir), deg * DEG); }

function vNorm(v) {
  const l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function vCross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

// Retarget one bone. `delta` is the character-space change from the T-pose. `parentRestInv` is the inverse of the
// parent's rest world rotation, and `restWorld` is this bone's rest world rotation.
// local = inverse(parentRestWorld) * delta * restWorld
export function retargetQuat(delta, parentRestInv, restWorld) {
  return qNorm(qMul(qMul(parentRestInv, delta), restWorld));
}

// Phase remapping. A real attack has three phases in seconds. The clip's t marks are 0 to 0.35 for startup,
// 0.35 to 0.5 for the active (contact) window, and 0.5 to 1 for recovery.
const PHASE_MARKS = { contact: 0.35, end: 0.5 };

export function remapPhase(elapsed, phases) {
  const [s, a, r] = phases;
  const e = Math.max(0, elapsed);
  if (e < s) return PHASE_MARKS.contact * (s > 0 ? e / s : 1);
  if (e < s + a) return PHASE_MARKS.contact + (PHASE_MARKS.end - PHASE_MARKS.contact) * (a > 0 ? (e - s) / a : 1);
  const rec = r > 0 ? (e - s - a) / r : 1;
  return Math.min(1, PHASE_MARKS.end + (1 - PHASE_MARKS.end) * rec);
}

// Linear time remap: elapsed seconds over `duration`, wrapped when looping.
export function remapTime(elapsed, duration, loop) {
  if (duration <= 0) return 1;
  if (loop) {
    const m = elapsed % duration;
    return (m < 0 ? m + duration : m) / duration;
  }
  return Math.min(1, Math.max(0, elapsed / duration));
}

function applyEase(name, a) {
  switch (name) {
    case 'in': return a * a;
    case 'out': return 1 - (1 - a) * (1 - a);
    case 'inOut': return a * a * (3 - 2 * a);
    case 'snap': return 0;
    case 'linear':
    default: return a;
  }
}

const EASE_NAMES = ['linear', 'in', 'out', 'inOut', 'snap'];

// Compile a clip for fast sampling. `boneList` is the array of bone names to animate, in a fixed order.
// Missing bones hold the last value (or the first later value before their first key). A bone that no key
// mentions is not animated: it gets an identity delta.
// Returns { duration, loop, n, keyT, keyEase, keyHips, keyQ, animated }: keys as Float32Arrays (half the memory).
export function compileClip(clip, boneList) {
  const keys = clip.keys;
  const n = keys.length, nb = boneList.length;
  const out = {
    duration: clip.duration, loop: !!clip.loop, n,
    keyT: new Float32Array(n), keyEase: new Uint8Array(n),
    keyHips: new Float32Array(n * 3), keyQ: new Float32Array(n * nb * 4),
    animated: new Uint8Array(nb),
  };
  const easeIdx = (name) => Math.max(0, EASE_NAMES.indexOf(name || 'linear'));
  for (let k = 0; k < n; k++) {
    const key = keys[k];
    out.keyT[k] = key.t;
    out.keyEase[k] = easeIdx(key.ease);
    const h = key.hips || [0, 0, 0];
    out.keyHips[k * 3] = h[0]; out.keyHips[k * 3 + 1] = h[1]; out.keyHips[k * 3 + 2] = h[2];
    for (let b = 0; b < nb; b++) {
      const e = key.pose && key.pose[boneList[b]];
      if (e) out.animated[b] = 1;
    }
    // Explicit values now; gaps are marked NaN and filled in the second pass.
    for (let b = 0; b < nb; b++) {
      const e = key.pose && key.pose[boneList[b]];
      const o = (k * nb + b) * 4;
      if (e) {
        const q = eulerToQuat(e[0], e[1], e[2]);
        out.keyQ[o] = q[0]; out.keyQ[o + 1] = q[1];
        out.keyQ[o + 2] = q[2]; out.keyQ[o + 3] = q[3];
      } else {
        out.keyQ[o + 3] = NaN; // marks a gap, filled below
      }
    }
  }
  for (let b = 0; b < nb; b++) {
    if (!out.animated[b]) {
      for (let k = 0; k < n; k++) {
        const o = (k * nb + b) * 4;
        out.keyQ[o] = 0; out.keyQ[o + 1] = 0;
        out.keyQ[o + 2] = 0; out.keyQ[o + 3] = 1;
      }
      continue;
    }
    // Backfill leading gaps from the first real key, then forward fill the rest.
    let first = -1;
    for (let k = 0; k < n; k++) if (!Number.isNaN(out.keyQ[(k * nb + b) * 4 + 3])) { first = k; break; }
    for (let k = 0; k < n; k++) {
      const o = (k * nb + b) * 4;
      if (Number.isNaN(out.keyQ[o + 3])) {
        if (k < first) { const so = (first * nb + b) * 4; out.keyQ.copyWithin(o, so, so + 4); }
        else { const po = ((k - 1) * nb + b) * 4; out.keyQ.copyWithin(o, po, po + 4); }
      }
    }
  }
  return out;
}

// Sample a compiled clip at normalized time t (0..1). Writes nb quats into outQ (length nb*4) and the hips
// offset into outHips (length 3). Allocation-free.
export function sampleCompiled(c, t, nb, outQ, outHips) {
  const n = c.n;
  if (n === 0) {
    for (let i = 0; i < nb * 4; i += 4) {
      outQ[i] = 0; outQ[i + 1] = 0;
      outQ[i + 2] = 0; outQ[i + 3] = 1;
    }
    outHips[0] = 0; outHips[1] = 0; outHips[2] = 0;
    return;
  }
  const tt = t < 0 ? 0 : t > 1 ? 1 : t;
  // Find the segment [k, k+1] with keyT[k] <= tt <= keyT[k+1].
  let k = 0;
  while (k < n - 2 && c.keyT[k + 1] < tt) k++;
  if (n === 1 || tt <= c.keyT[0]) k = 0;
  const k1 = Math.min(k + 1, n - 1);
  const t0 = c.keyT[k], t1 = c.keyT[k1];
  let a = t1 > t0 ? (tt - t0) / (t1 - t0) : 1;
  if (a < 0) a = 0; else if (a > 1) a = 1;
  a = applyEase(EASE_NAMES[c.keyEase[k]], a);
  const h0 = k * 3, h1 = k1 * 3;
  outHips[0] = c.keyHips[h0] + (c.keyHips[h1] - c.keyHips[h0]) * a;
  outHips[1] = c.keyHips[h0 + 1] + (c.keyHips[h1 + 1] - c.keyHips[h0 + 1]) * a;
  outHips[2] = c.keyHips[h0 + 2] + (c.keyHips[h1 + 2] - c.keyHips[h0 + 2]) * a;
  for (let b = 0; b < nb; b++) {
    const o0 = (k * nb + b) * 4, o1 = (k1 * nb + b) * 4;
    if (a === 0) {
      outQ[b * 4] = c.keyQ[o0]; outQ[b * 4 + 1] = c.keyQ[o0 + 1];
      outQ[b * 4 + 2] = c.keyQ[o0 + 2]; outQ[b * 4 + 3] = c.keyQ[o0 + 3];
      continue;
    }
    slerpInto(outQ, b * 4, c.keyQ, o0, c.keyQ, o1, a);
  }
}
