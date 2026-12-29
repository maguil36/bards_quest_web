// strings.js: strings that carry on across a weapon swap. After two hits with the whip and a swap, the axe goes on
// with its third light, or with the heavy that follows its second one.
function lights(w, air) {
  const keys = [];
  for (let k = air ? w.start.airLight : w.start.light; k && !keys.includes(k); k = w.moves[k].next.light) keys.push(k);
  return keys;
}
// The move `button` makes with weapon w after `depth` hits with other weapons. Past the end of its string: its swap move.
export function carryKey(w, depth, button, air) {
  const s = lights(w, air);
  if (button === 'light') return s[depth] || w.start.swap || s[0];
  const last = s[Math.min(depth, s.length) - 1];
  return (last && w.moves[last].next.heavy) || (air ? w.start.airHeavy : w.start.heavy);
}
