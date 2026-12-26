// vec.js: small vector helpers on plain { x, y, z } objects. The sim never imports three.
export const v = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const copy = (o, a) => { o.x = a.x; o.y = a.y; o.z = a.z; return o; };
export const add = (a, b) => v(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a, b) => v(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (a, s) => v(a.x * s, a.y * s, a.z * s);
export const addScaled = (o, a, s) => { o.x += a.x * s; o.y += a.y * s; o.z += a.z * s; return o; };
export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a, b) => v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const len = (a) => Math.hypot(a.x, a.y, a.z);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const norm = (a) => { const l = len(a); return l > 1e-9 ? scale(a, 1 / l) : v(); };
// The part of `a` that lies in the plane with normal `up`.
export const flat = (a, up) => { const d = dot(a, up); return v(a.x - up.x * d, a.y - up.y * d, a.z - up.z * d); };
