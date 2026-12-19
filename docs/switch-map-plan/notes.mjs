// Plan text and proposed overlays for render.mjs. Tile coordinates are local to each floor.

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const label = (T, x, y, s, color, dy = -10, size = 10) => {
    const cx = x * T + 8, cy = y * T + 8 + dy;
    const t = (more) => `<text x="${cx}" y="${cy}" ${more} font-size="${size}" font-weight="bold" text-anchor="middle" font-family="Menlo,monospace">${esc(s)}</text>`;
    return t('stroke="#000" stroke-width="3"') + t(`fill="${color}"`);
};

// Someone standing at (x, y) and looking toward (fx, fy).
const person = (x, y, name, color, fx, fy, dy = -11) => T => {
    const cx = x * T + 8, cy = y * T + 8;
    const a = Math.atan2(fy - y, fx - x);
    const ax = cx + Math.cos(a) * 13, ay = cy + Math.sin(a) * 13;
    return `<line x1="${cx}" y1="${cy}" x2="${ax}" y2="${ay}" stroke="${color}" stroke-width="2.5"/>` +
        `<circle cx="${ax}" cy="${ay}" r="2.5" fill="${color}"/>` +
        `<circle cx="${cx}" cy="${cy}" r="7" fill="${color}" stroke="#000"/>` + label(T, x, y, name, color, dy);
};

const arrowHead = (x, y, a, color) => {
    const p = (d, s) => `${x + Math.cos(a) * d - Math.sin(a) * s},${y + Math.sin(a) * d + Math.cos(a) * s}`;
    return `<polygon points="${p(6, 0)} ${p(-4, 4.5)} ${p(-4, -4.5)}" fill="${color}" stroke="#000" stroke-width="0.8"/>`;
};

// A guard's route. 'loop' and 'oneway' get forward arrows; 'pingpong' gets arrows both ways.
const route = (points, mode, color = '#ff5a5a') => T => {
    const px = points.map(([x, y]) => [x * T + 8, y * T + 8]);
    if (mode === 'loop') px.push(px[0]);
    let svg = `<polyline points="${px.map(p => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2" opacity="0.9"/>`;
    for (let i = 0; i < px.length - 1; i++) {
        const [[x1, y1], [x2, y2]] = [px[i], px[i + 1]];
        const a = Math.atan2(y2 - y1, x2 - x1);
        const len = Math.hypot(x2 - x1, y2 - y1);
        const steps = Math.max(1, Math.round(len / (T * 7)));
        for (let k = 1; k <= steps; k++) {
            const f = k / (steps + 1);
            const [mx, my] = [x1 + (x2 - x1) * f, y1 + (y2 - y1) * f];
            if (mode === 'pingpong') {
                svg += arrowHead(mx + Math.cos(a) * 7, my + Math.sin(a) * 7, a, color) + arrowHead(mx - Math.cos(a) * 7, my - Math.sin(a) * 7, a + Math.PI, color);
            } else svg += arrowHead(mx, my, a, color);
        }
    }
    return svg;
};

const guard = (x, y, color = '#c0392b', r = 5.5, text = '') => T =>
    `<circle cx="${x * T + 8}" cy="${y * T + 8}" r="${r}" fill="${color}" stroke="#000" stroke-width="1.5"/>` +
    (text ? label(T, x, y, text, '#fff', 3, 7.5) : '');

const note = (x, y, s, color = '#ffb86b', dy = -12, size = 10) => T => label(T, x, y, s, color, dy, size);
const ring = (x, y, r, color) => T => `<circle cx="${x * T + 8}" cy="${y * T + 8}" r="${r * T}" fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="5,4"/>`;
const cross = (x, y) => T => `<path d="M${x * T - 2} ${y * T - 2} L${x * T + 18} ${y * T + 18} M${x * T + 18} ${y * T - 2} L${x * T - 2} ${y * T + 18}" stroke="#ff4040" stroke-width="3"/>`;

// The Prospit transport pad the dreamers arrived on.
const pad = (x, y) => T => {
    const cx = x * T, cy = y * T;
    return `<circle cx="${cx}" cy="${cy}" r="${T * 0.75}" fill="#f7e27a" opacity="0.2"/>` +
        `<circle cx="${cx}" cy="${cy}" r="${T * 0.45}" fill="none" stroke="#f7e27a" stroke-width="2"/>` +
        `<circle cx="${cx}" cy="${cy}" r="2.5" fill="#fffbe0"/>`;
};

// Austine speaks from the west end of the hall. Everyone else faces him.
const A = [5, 10];
export const PROPOSED = {
    base1: {
        hideSpawns: true,
        overlays: [
            ring(5, 10, 9, '#00b35c'),
            person(5, 10, 'Austine', '#00b35c', 9, 10),
            note(5, 10, '(speech)', '#00b35c', 20, 9),
            person(9, 10, 'Opal', '#e8e8e8', ...A),
            person(9, 11, 'Tyson', '#7aa83a', ...A, 20),
            person(12, 8, 'Victor', '#ff5050', ...A),
            person(10, 6, 'Chloe', '#4ac925', ...A),
            person(7, 6, 'Isabela', '#e03030', ...A),
            person(5, 2, 'Nicholas', '#f2a400', ...A),
            person(13, 13, 'Alexis', '#b04ad0', ...A, 20),
            pad(60.5, 10.5),
            note(60, 12, 'Prospit transport pad', '#f7e27a', 6, 9),
        ],
    },
    base2: {
        hide: ['E'],
        hideAt: ['15,3'],
        overlays: [
            // Two guards keep coming down the tower stairs until Opal's quests are done.
            route([[0, 10], [1, 9], [64, 9], [65, 10]], 'oneway', '#ff7ad9'),
            route([[65, 10], [64, 11], [1, 11], [0, 10]], 'oneway', '#ff7ad9'),
            note(16, 6, 'comes down the West Spire stair', '#ff7ad9', 3, 9),
            note(56, 14, 'comes down the East Spire stair', '#ff7ad9', 3, 9),
            // Four guards on fixed routes.
            route([[3, 8], [20, 8], [20, 13], [3, 13]], 'loop'), guard(3, 8),
            route([[2, 15], [9, 15], [9, 19], [16, 19], [16, 15], [21, 15]], 'pingpong'), guard(2, 15),
            route([[24, 3], [24, 17], [39, 17], [39, 3]], 'loop'), guard(24, 3),
            route([[45, 7], [64, 7], [64, 13], [45, 13]], 'loop'), guard(45, 7),
            // The lost pet, locked in the cell the boulder lesson opens. The agent stands just
            // outside the bars, looking at the plate, so moving the boulder means a fight.
            T => `<circle cx="${15 * T + 8}" cy="${3 * T + 8}" r="6" fill="#ff9ad5" stroke="#000"/>`,
            note(15, 3, 'lost pet', '#ff9ad5', -12),
            T => `<polygon points="${12 * T + 2},${3 * T + 8} ${8 * T},${2 * T + 2} ${8 * T},${4 * T + 14}" fill="#ff8c1a" opacity="0.22"/>`,
            guard(12, 3, '#ff8c1a', 7.5, 'AG'),
            note(10, 5, 'Derse agent watches the plate', '#ff8c1a', 6, 9),
            cross(0, 10), cross(65, 10),
            note(4, 11, 'Opal stops here', '#ff6060', 10, 9),
            note(61, 11, 'Opal stops here', '#ff6060', 10, 9),
        ],
    },
    west3: { overlays: [note(4, 13, 'pet moves to 2F', '#ffb86b', -4)] },
};

export const INTRO = `
<h3>Round 2: 1F and 2F (the towers come next, once these are right)</h3>
<div class="flow">
  <div><b>1F · opening</b><br>The dreamers have just arrived from Prospit by the transport pad on the east side. They've gathered at the west end round Austine, who is giving a speech. You start as Opal in the front row beside Tyson. The grand stair up is clear.</div>
  <div><b>2F · Opal's tutorial</b><br>Opal finishes <i>all</i> her quests on 1F–2F. Derse guards patrol, two more keep coming down the tower stairs while she still has quests, and a Derse agent guards the cell holding the lost pet.</div>
  <div><b>Rescue the pet</b><br>Push the boulder onto the plate, the cell bars open, then talk to the pet and it follows you. That finishes "rescue the lost pet" and unlocks Chloe.</div>
  <div><b>The spire stairs open in stages</b><br>Until Opal's quests are done, sentries guard both spire stairs for everyone. Then everyone but Opal may climb; once Alexis has talked to her, the sentries leave and she climbs too. Once her quests are done she can't start fights. Apparate always takes her back to her 1F spot.</div>
</div>
<h3>Changes in this round</h3>
<ul>
  <li class="new"><b>1F gathering at the west end</b>, so nobody blocks the grand stair. Austine speaks, and everyone faces him.</li>
  <li class="new"><b>Prospit transport pad on the east side</b> of 1F (decoration), showing where everyone arrived.</li>
  <li class="new"><b>2F guards walk real routes.</b> Arrows show the direction: one-way arrows are loops, and double arrows are back-and-forth routes.</li>
  <li class="new"><b>Two guards come down the stairs</b> (pink). One comes down the West Spire stair and walks the length of 2F to the East Spire stair, where it goes up. The other walks the opposite way. Until the east lever is pulled, the east-hall gates block them, so each turns back at the gates and goes back up the stair it came from. A new one comes down about 15 seconds after the last one leaves or is beaten, until Opal's quests are complete. The four route guards don't come back once beaten.</li>
  <li class="new"><b>The lost pet is a character, not an item.</b> It waits behind bars where the puzzle piece was. A Derse agent (tougher than the guards) stands just outside the bars, looking straight at the plate the boulder has to go on, so freeing the pet means fighting him.</li>
  <li class="new"><b>Enemies:</b> 2F has only Derse guards plus that one agent. Above 2F there are only agents, archagents and the bosses (we'll do those floors next).</li>
  <li class="change"><b>Placeholder items become grist.</b> See the table below.</li>
</ul>
<h3>Items: what the quests actually need</h3>
<table class="items">
<tr><th>Item</th><th>Needed by</th><th>Keep?</th></tr>
<tr><td>ability_amulet</td><td>Tyson takes it from Courtyard Droll's drop on West 5F and delivers it to Austine (unlocks Austine). Replaces the old placeholder <code>necessary_item</code>.</td><td class="new">keep</td></tr>
<tr><td>queen_map</td><td>Austine: "intel on the Black Queen"</td><td class="new">keep</td></tr>
<tr><td>zillian_zillium</td><td>Isabela: collect a zillion Zillium grist (now grist, not an item; her chest holds a zillion)</td><td class="change">now grist</td></tr>
<tr><td>finalWeapon</td><td>Isabela: "alchemize the Axe of Zillyhoo". Now 1,500 Build grist in her chest; the axe is made in the Alchemizer.</td><td class="change">now grist</td></tr>
<tr><td>guidebook</td><td>Nicholas finds it and delivers it to Austine</td><td class="new">keep</td></tr>
<tr><td>lost_pet</td><td>Chloe: "rescue the lost pet"</td><td class="change">becomes a character (above)</td></tr>
<tr><td>puzzlePiece, shieldOfValor, heroicSword, healingTool, opalMap, austineMap</td><td>No quest checks them. Only an old, unused completion check mentions them.</td><td class="change">replace with grist</td></tr>
</table>
<p>Alexis's "collect 6 weapons" is filled by weapons taken in battle, not from chests, so no chest is needed for it.</p>
<h3>Questions for you</h3>
<ul class="q">
  <li>Opal's quest says "Win a battle". Keep one win, or make it a count (e.g. 3)?</li>
  <li>Should Austine's speech play as a short dialogue when a new game starts, or is the arrangement enough?</li>
  <li>Towers (next round): is Alexis OK as the boulder-pusher upstairs, since Opal can't go up?</li>
  <li>opalMap and austineMap open a small logic-puzzle mini-game. Keep that mini-game guarding grist, or make them plain chests?</li>
</ul>`;

export const NOTES = {
    base1: `
<h3 class="new">Opening scene (arrows show who faces where)</h3>
<ul>
  <li><b>Austine</b>: west end, on the carpet, giving the speech.</li>
  <li><b>Opal and Tyson</b>: shoulder to shoulder in the front row, looking straight at Austine. You start as Opal here, and this is the spot Apparate returns her to.</li>
  <li><b>Victor</b>: near the front but a step further out.</li>
  <li><b>Nicholas</b>: off to the side in the upper-left alcove, looking straight at Austine but not really part of the group.</li>
  <li><b>Chloe</b>: between Victor and Nicholas, closer to Victor, a little further forward than him, facing Austine from the side.</li>
  <li><b>Isabela</b>: between Nicholas, Chloe and Austine, facing Austine from that same side.</li>
  <li><b>Alexis</b>: on the opposite side of the group, facing Austine.</li>
</ul>
<h3 class="new">East side</h3>
<ul><li>A small glowing Prospit transport pad on the carpet, where the group arrived. Decoration only.</li></ul>
<h3>Unchanged</h3><ul><li>Safe floor with no guards or puzzles. Signs teach the controls. The grand stair to 2F is north-centre.</li>
<li class="q">The empty alcoves could become the dreamers' beds (decoration). OK?</li></ul>`,
    base2: `
<h3 class="new">Enemies (all Derse guards except the agent)</h3>
<ul>
  <li><b>Pink:</b> two guards that come down the tower stairs, one from each end, and walk the length of the floor. They keep coming until Opal's quests are done.</li>
  <li><b>West hall</b>: loops clockwise round the hall.</li>
  <li><b>South-west gallery</b>: zig-zags between the pillars and back.</li>
  <li><b>Plaza</b>: loops round the plaza.</li>
  <li><b>East hall</b>: loops round the hall (behind the lever gates).</li>
  <li><b>Derse agent</b> (orange): stands just outside the pet's bars, looking at the plate (the shaded area is what he sees). Pushing the boulder puts you in his sight, so freeing the pet means beating him. Once beaten he stays down.</li>
</ul>
<h3 class="new">Lost pet</h3>
<ul><li>The pet replaces the puzzle piece in the cell. Push the boulder onto the plate, the bars open, then talk to the pet and it follows you.</li></ul>
<h3>Unchanged lessons</h3><ul>
  <li>The east lever opens the east hall. Closets preview each character's ability, with grist inside.</li>
  <li>The red crosses mark the spire stairs: guarded for everyone until Opal's quests are done, then for Opal until Alexis has talked to her.</li></ul>`,
    west3: `<h3>Not revised yet</h3><ul><li>We'll redo the tower floors after 1F and 2F. Placeholder chests already show as grist. The lost pet moves to 2F.</li></ul>`,
    west4: `<h3>Not revised yet</h3>`,
    west5: `<h3>Not revised yet</h3>`,
    east3: `<h3>Not revised yet</h3>`,
    east4: `<h3>Not revised yet</h3>`,
    skia: `<h3>Not revised yet</h3>`,
};
