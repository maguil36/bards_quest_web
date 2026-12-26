// fraymotifStyle.js: paints a Fraymotif button in its aspect colours. Used by the battle menu (battleUIFraymotif.js)
// and the character window's Fraymotifs area (map/mapStatsFray.js). Looks: css/switch-battle.css and css/switch-stats-fray.css (.fm-*).
// A joint fraymotif keeps the caster's colours and takes its hover effect from the (first) partner's aspect, in that
// partner's colour (--fm-fx), e.g. Tyson's Oblivion Oratorio is Doom green with Opal's stars.
// CSSOM only (no inline style attributes): style.setProperty.

import { getCharacterPalette, getCharacterAspect, getAspectColor } from '../constants.js';
import { getFraymotifPartnerHexes } from './battleFraymotifData.js';

// Text colour for a name on `bg`: the aspect's `fg` when it already reads (contrast 4:1 or better, the names are big
// pixel text), else fg mixed toward white (if it is lighter than bg) or black (if darker) until it does. Keeps the aspect's hue.
const MIN_CONTRAST = 4;
const rgb = (hex) => { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = (c) => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const hex = (c) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
function liftToward(b, f, toward) {
  for (let i = 0; i <= 25; i++) {
    if (contrast(b, f) >= MIN_CONTRAST) return { f, i };
    f = f.map((v, k) => v + (toward[k] - v) * 0.2);
  }
  return { f, i: 99 };
}
export function readableText(bg, fg) {
  const b = rgb(bg);
  const f = rgb(fg);
  const light = liftToward(b, f, [255, 255, 255]);
  const dark = liftToward(b, f, [0, 0, 0]);
  // Keep the aspect's own look (light text stays light, dark stays dark); flip only if that can't get there.
  const first = lum(f) >= lum(b) ? light : dark;
  const other = first === light ? dark : light;
  return hex((first.i <= 25 ? first : other).f);
}

// The hover effect of one layer (css/switch-fraymotif-hover.css, one look per aspect). Most aspects are pure CSS, so the
// span is empty; mind (synapse), life (growth) and rage (lightning) draw an SVG in the 360x40 box that the CSS animates.
const SVG_NS = 'http://www.w3.org/2000/svg';
// `vars`: CSS custom properties for the element's animation (--d delay, --t duration), in seconds.
const svgEl = (tag, attrs, vars) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (typeof vars === 'number') vars = { d: vars };
  for (const [k, v] of Object.entries(vars || {})) el.style.setProperty(`--${k}`, `${v}s`);
  return el;
};
const svgRoot = () => svgEl('svg', { viewBox: '0 0 360 40', preserveAspectRatio: 'none', class: 'fm-fx-svg' });

// mind: a mesh of neuron paths across the box (some fork off others), two sparks running along each, and a node at every
// junction firing at its own pace (0.3 to 0.6 s), so the whole box is busy.
const AXONS = [
  'M0 22 L40 18 L70 26 L110 14 L150 20 L190 10',
  'M360 28 L320 22 L290 32 L250 18 L215 26 L180 30',
  'M60 36 L95 30 L120 34 L160 26 L200 32 L240 34 L280 26 L320 20 L360 12',
  'M160 26 L175 14 L205 6',
  'M0 6 L30 10 L55 4 L90 8 L120 3 L150 2 L190 10 L215 12 L240 6',
  'M360 4 L330 9 L300 5 L270 11 L240 6',
  'M110 14 L130 6 L150 2',
  'M250 18 L265 30 L290 38',
  'M0 34 L25 30 L45 38 L70 26',
  'M300 5 L310 16 L320 22',
  'M90 8 L95 20 L110 14',
  'M200 32 L215 26 L230 20 L250 18',
];
const NODES = [[40, 18], [110, 14], [70, 26], [250, 18], [160, 26], [200, 32], [175, 14], [30, 10], [90, 8], [120, 3],
  [150, 2], [190, 10], [240, 6], [300, 5], [270, 11], [130, 6], [265, 30], [25, 30], [320, 20], [280, 26], [215, 26],
  [310, 16], [95, 20], [230, 20], [55, 4], [345, 18]];

function buildSynapse() {
  const svg = svgRoot();
  for (const d of AXONS) svg.appendChild(svgEl('path', { class: 'fm-axon', d, pathLength: '100' }));
  AXONS.forEach((d, i) => svg.appendChild(svgEl('path', { class: 'fm-spark', d, pathLength: '100' }, { d: -((i * 0.13) % 0.5) })));
  NODES.forEach(([cx, cy], i) => svg.appendChild(svgEl('circle', { class: 'fm-node', cx, cy, r: '2.5' },
    { d: -((i * 0.17) % 0.6), t: 0.3 + ((i * 7) % 4) * 0.1 })));
  return svg;
}

// life: overgrowth. Vines rise from the bottom edge and hang from the top one, close together and of mixed heights,
// curling both ways; each opens three leaves (two greens) after it has grown, and some end in a small flower.
// Each vine: [x, height 0..1, curl 1 or -1, from 'b' (bottom) or 't' (top)].
const VINES = [
  [6, 0.9, 1, 'b'], [26, 0.6, -1, 'b'], [44, 1, 1, 'b'], [66, 0.7, -1, 'b'], [86, 0.95, 1, 'b'], [104, 0.55, -1, 'b'],
  [124, 0.85, 1, 'b'], [146, 1, -1, 'b'], [166, 0.65, 1, 'b'], [186, 0.9, -1, 'b'], [206, 0.6, 1, 'b'], [226, 1, -1, 'b'],
  [246, 0.75, 1, 'b'], [266, 0.95, -1, 'b'], [286, 0.6, 1, 'b'], [306, 0.9, -1, 'b'], [326, 0.7, 1, 'b'], [348, 1, -1, 'b'],
  [16, 0.45, -1, 't'], [58, 0.55, 1, 't'], [98, 0.4, -1, 't'], [138, 0.5, 1, 't'], [178, 0.45, -1, 't'], [218, 0.55, 1, 't'],
  [258, 0.4, -1, 't'], [298, 0.5, 1, 't'], [338, 0.45, -1, 't'],
];
// The unit vine (x offset, height 0 at its root .. 1 at its tip) as two cubic segments, as in the old single vine.
const VINE_SEGS = [
  [[0, 0], [-16, 0.25], [18, 0.4], [2, 0.65]],
  [[2, 0.65], [-6, 0.8], [6, 0.9], [14, 0.78]],
];
const bez = (p, t) => {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]);
};

function buildGrowth() {
  const svg = svgRoot();
  VINES.forEach(([x, h, curl, from], i) => {
    // A point of the unit vine in the box: x mirrored by curl, height scaled and measured from the edge it grows from.
    const at = ([dx, dy]) => [x + dx * curl, from === 'b' ? 40 - dy * 38 * h : dy * 38 * h];
    const pt = (q) => at(q).map((v) => v.toFixed(1)).join(' ');
    const d = `M${pt(VINE_SEGS[0][0])} ` + VINE_SEGS.map((seg) => `C${pt(seg[1])} ${pt(seg[2])} ${pt(seg[3])}`).join(' ');
    const delay = (i % 9) * 0.07 + (from === 't' ? 0.25 : 0);
    svg.appendChild(svgEl('path', { class: 'fm-vine', d, pathLength: '100' }, { d: delay }));
    // Three leaves along it, alternating sides, then (every third vine) a flower at the tip.
    [[0, 0.35, 1], [0, 0.8, -1], [1, 0.5, 1]].forEach(([s, t, side], j) => {
      const [lx, ly] = at(bez(VINE_SEGS[s], t));
      const g = svgEl('g', { transform: `rotate(${side * curl * 35} ${lx.toFixed(1)} ${ly.toFixed(1)})` });
      g.appendChild(svgEl('ellipse', { class: j === 1 ? 'fm-leaf is-dark' : 'fm-leaf', cx: (lx + side * 4).toFixed(1), cy: ly.toFixed(1), rx: '5', ry: '2.4' },
        { d: delay + 0.5 + j * 0.12 }));
      svg.appendChild(g);
    });
    if (i % 3 === 0) {
      const [fx, fy] = at(VINE_SEGS[1][3]);
      svg.appendChild(svgEl('circle', { class: 'fm-flower', cx: fx.toFixed(1), cy: fy.toFixed(1), r: '2.2' }, { d: delay + 0.9 }));
    }
  });
  return svg;
}

// rage: lightning. Jagged bolts strike from the top edge down to the bottom one, in two volleys per 1.2 s cycle
// (--d 0 and -0.6 s); each volley lands with the layer's flash and shake (css/switch-fraymotif-hover.css).
// Each bolt: [main path, fork].
const BOLTS = [
  ['M22 0 L30 8 L20 14 L33 22 L25 29 L36 40', 'M30 8 L42 12 L39 18'],
  ['M96 0 L88 7 L99 13 L86 21 L97 28 L90 40', 'M86 21 L76 25 L79 31'],
  ['M160 0 L170 9 L158 15 L171 24 L162 31 L172 40', 'M158 15 L148 19 L151 26'],
  ['M232 0 L224 8 L236 15 L223 23 L233 30 L226 40', 'M236 15 L247 18 L244 25'],
  ['M300 0 L309 7 L297 14 L311 22 L301 30 L310 40', 'M297 14 L287 18 L290 24'],
  ['M344 0 L336 9 L348 16 L338 25 L347 32 L341 40', 'M338 25 L328 29'],
];

function buildLightning() {
  const svg = svgRoot();
  BOLTS.forEach(([main, fork], i) => {
    const vars = { d: i % 2 ? -0.6 : 0 };
    svg.appendChild(svgEl('path', { class: 'fm-bolt-glow', d: main, pathLength: '100' }, vars));
    svg.appendChild(svgEl('path', { class: 'fm-bolt', d: main, pathLength: '100' }, vars));
    svg.appendChild(svgEl('path', { class: 'fm-bolt is-fork', d: fork, pathLength: '100' }, vars));
  });
  return svg;
}

const ASPECT_FX = { mind: buildSynapse, life: buildGrowth, rage: buildLightning };

export function buildAspectFx(aspect) {
  const fx = document.createElement('span');
  fx.className = 'fm-fx';
  fx.setAttribute('aria-hidden', 'true');
  const build = ASPECT_FX[aspect];
  if (build) fx.appendChild(build());
  return fx;
}

// Paints `button` for the fraymotif `name` cast by `castIds` (fraymotifCast: caster first, then partners).
// `ready`: charge is enough and no partner is missing. `makeCanvas(text, color)` returns the pixel-text canvas.
// One layer in the caster's palette; its hover effect (.fm-aspect-<aspect>, --fm-fx) is the partner's for a joint one.
// `party` (a 'party' fraymotif, Bloodborne Ballad): the hover stays the caster's aspect, whoever the allies are.
export function paintFraymotifButton(button, castIds, { ready, name, makeCanvas, party = false }) {
  const [casterId, partnerId] = castIds;
  const joint = !!partnerId;
  button.innerHTML = '';
  button.classList.add('fm-aspect');
  button.classList.toggle('fm-joint', joint);
  button.classList.toggle('fm-party', !!party);
  button.classList.toggle('is-ready', !!ready);
  button.classList.toggle('is-dim', !ready);

  const palette = getCharacterPalette(casterId);
  const fxId = joint && !party ? partnerId : casterId;
  const fxAspect = getCharacterAspect(fxId);
  const layer = document.createElement('span');
  layer.className = 'fm-layer';
  layer.classList.add(`fm-aspect-${fxAspect}`);
  layer.dataset.fx = fxAspect;
  layer.style.setProperty('--fm-bg', palette.bg);
  layer.style.setProperty('--fm-fg', palette.fg);
  layer.style.setProperty('--fm-fx', getCharacterPalette(fxId).fg);
  layer.appendChild(buildAspectFx(fxAspect));
  const canvas = makeCanvas(name, readableText(palette.bg, palette.fg));
  if (canvas) layer.appendChild(canvas);
  else layer.appendChild(document.createTextNode(name));
  button.appendChild(layer);
  return button;
}

// The colour a character's share shows in on a fraymotif's charge bar: their aspect's fg, the colour a joint button's
// outline and hover effect use for them; the aspect colour when that fg is too dark to see on the dark track (doom).
export function chargeColor(characterId) {
  const fg = getCharacterPalette(characterId).fg;
  return lum(rgb(fg)) < 0.02 ? getAspectColor(getCharacterAspect(characterId)) : fg;
}

// Fills `bar` (a .fraymotif-charge) with one segment per contributor, in paying order (chargeShares:
// [{ id, amount }]), each drawn as its share of `cost` in that character's chargeColor. Shares past the cost are not
// drawn. .is-full when the shares reach the cost. Used by the battle menu and the character window alike.
export function paintChargeBar(bar, cost, shares) {
  bar.replaceChildren();
  let total = 0;
  for (const { id, amount } of shares) {
    const take = Math.max(0, Math.min(amount, cost - total));
    if (take <= 0) continue;
    total += take;
    const part = document.createElement('span');
    part.className = 'fraymotif-charge-part';
    part.dataset.id = id;
    part.style.setProperty('width', `${(take / cost) * 100}%`);
    part.style.setProperty('background', chargeColor(id));
    bar.appendChild(part);
  }
  bar.classList.toggle('is-full', total >= cost);
  return bar;
}

// The hidden partner-hexagon layers for `characterId`'s fraymotif screen: one .fm-hex.fm-hex-<aspect> per joint
// partner's aspect (getFraymotifPartnerHexes), each the full background area with that hexagon image. They go inside
// the element that shows the background (same box), and css/switch-fraymotif-hover.css shows one only while a joint
// fraymotif button with that partner's effect is hovered or focused. `dir` is the URL of images/battleUI/.
// Neighbouring hexagons overlap at their edges (Austine's mind and Isabela's blood, for one), so the caster's own hexagon
// is laid last and always shown (.fm-hex-own): a partner's hexagon never cuts into the caster's icon.
export function buildPartnerHexes(characterId, dir, allyIds = []) {
  const make = (cls, path) => {
    const hex = document.createElement('div');
    hex.className = `fm-hex ${cls}`;
    hex.setAttribute('aria-hidden', 'true');
    hex.style.setProperty('background-image', `url('${dir}${path}')`);
    return hex;
  };
  const own = getCharacterAspect(characterId);
  // A party fraymotif (Bloodborne Ballad) lights every hexagon of a living ally in this battle at once (.fm-hex-party).
  const partyAspects = new Set(allyIds.map((id) => getCharacterAspect(id)).filter((a) => a && a !== own));
  const hexes = getFraymotifPartnerHexes(characterId, allyIds)
    .map(({ aspect, path }) => make(`fm-hex-${aspect}${partyAspects.has(aspect) ? ' fm-hex-party' : ''}`, path));
  if (hexes.length) hexes.push(make('fm-hex-own', `fraymotifs/hex/${own}.png`));
  return hexes;
}
