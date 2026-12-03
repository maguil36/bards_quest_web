// Plan text and proposed overlays for render.mjs. Tile coordinates are local to each floor.

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const label = (T, x, y, s, color, dy = -10) => {
    const cx = x * T + 8, cy = y * T + 8 + dy;
    return `<text x="${cx}" y="${cy}" stroke="#000" stroke-width="3" font-size="10" font-weight="bold" text-anchor="middle" font-family="Menlo,monospace">${esc(s)}</text>` +
        `<text x="${cx}" y="${cy}" fill="${color}" font-size="10" font-weight="bold" text-anchor="middle" font-family="Menlo,monospace">${esc(s)}</text>`;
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

const newGuard = (x, y, patrol) => T => {
    const cx = x * T + 8, cy = y * T + 8;
    const line = patrol ? `<line x1="${cx}" y1="${cy}" x2="${cx + patrol[0] * T}" y2="${cy + patrol[1] * T}" stroke="#ff5a5a" stroke-width="1.5" stroke-dasharray="3,2"/>` : '';
    return line + `<circle cx="${cx}" cy="${cy}" r="8" fill="none" stroke="#7dffb0" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="5.5" fill="#c0392b" stroke="#000"/>`;
};

const note = (x, y, s, color = '#ffb86b', dy = -12) => T => label(T, x, y, s, color, dy);
const ring = (x, y, r, color) => T => `<circle cx="${x * T + 8}" cy="${y * T + 8}" r="${r * T}" fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="5,4"/>`;
const cross = (x, y) => T => `<path d="M${x * T - 2} ${y * T - 2} L${x * T + 18} ${y * T + 18} M${x * T + 18} ${y * T - 2} L${x * T - 2} ${y * T + 18}" stroke="#ff4040" stroke-width="3"/>`;

// Austine speaks from the foot of the grand stair. Everyone else faces him.
const A = [33, 5];
export const PROPOSED = {
    base1: {
        hideSpawns: true,
        overlays: [
            ring(33, 5, 6.5, '#00b35c'),
            person(33, 5, 'Austine (speaking)', '#00b35c', 33, 9),
            person(32, 9, 'Opal', '#e8e8e8', ...A, 20),
            person(34, 9, 'Tyson', '#7aa83a', ...A, 20),
            person(37, 10, 'Victor', '#ff5050', ...A, 20),
            person(28, 9, 'Isabela', '#e03030', ...A, 20),
            person(26, 7, 'Chloe', '#4ac925', ...A),
            person(24, 4, 'Nicholas', '#f2a400', ...A, 20),
            person(46, 13, 'Alexis', '#b04ad0', ...A, 20),
        ],
    },
    base2: {
        overlays: [
            newGuard(8, 16, [5, 0]), newGuard(14, 18, [5, 0]), newGuard(25, 8, [0, 4]), newGuard(40, 8, [0, 4]),
            newGuard(13, 10), newGuard(60, 10),
            cross(0, 10), cross(65, 10),
            note(4, 9, 'Opal stops here', '#ff6060', -4),
            note(61, 9, 'Opal stops here', '#ff6060', -4),
        ],
    },
    west3: {
        overlays: [
            note(4, 13, 'pet room: boulder door', '#ffb86b', -6),
            note(4, 13, 'becomes a gap bridge', '#ffb86b', 6),
            note(35, 13, 'boulder: Alexis pushes', '#ffb86b', -4),
        ],
    },
    skia: { overlays: [note(34, 16, 'boulder: Alexis pushes', '#ffb86b', -4)] },
    east4: { overlays: [note(28, 3, 'map cases: Austine only', '#ffb86b', -4)] },
};

export const INTRO = `
<h3>How the game flows (proposed)</h3>
<div class="flow">
  <div><b>1F · opening</b><br>Everyone listens to Austine's speech. You start as Opal in the front row next to Tyson.</div>
  <div><b>2F · Opal's tutorial</b><br>Opal finishes <i>all</i> her quests on 1F–2F: talk to Austine, win a fight, use her 5 strife moves, talk to Austine again, switch to someone. Guards here respawn until she's done.</div>
  <div><b>Opal stays below</b><br>Opal can't climb the tower stairs. After her quests she can't start fights. If she ever gets upstairs anyway, her only move is Apparate.</div>
  <div><b>Switch out</b><br>Talking to all six unlocks Isabela, and Opal switches to her. Finishing Opal's quests unlocks Tyson. Nicholas unlocks from his mini-game.</div>
  <div><b>West 3F</b><br>Isabela bridges the gaps to the lost pet, which unlocks Chloe. Anyone beats HB, which unlocks Alexis. Alexis smashes into the stair up.</div>
  <div><b>West 4F</b><br>Alexis clears rubble. Two people work the drill-yard plate and lever to reach the stair up. Tyson walks the miasma to the lever that opens East 4F's stair gate.</div>
  <div><b>West 5F</b><br>Chloe clears growth to the vault lever. Tyson crosses the miasma for the necessary item, and delivering it unlocks Austine. CD boss.</div>
  <div><b>East 3F–4F</b><br>Isabela rebuilds the span, Nicholas shoots targets (zillium, guidebook), Austine reads the seals. The East 4F stair gate needs Tyson's lever and Austine's seal. SS boss.</div>
  <div><b>East 5F · Skia</b><br>The Queen's study: one person holds the plate, Austine reads the seal to reach the queen map. The forge needs Alexis and Isabela for the final weapon. DD boss. Victor's bonus is to return here.</div>
</div>
<h3>Rules this plan adds</h3>
<ul>
  <li class="new"><b>Speech opening.</b> 1F starts with everyone gathered round Austine, each facing him (arrows on the 1F map).</li>
  <li class="new"><b>Six tutorial guards on 2F</b> (green-ringed on the 2F map). A defeated guard comes back about 20 seconds later, once it's out of sight, until Opal's quests are complete. Then they stay down.</li>
  <li class="new"><b>No fights as Opal after her quests.</b> Guards ignore her and don't trigger encounters.</li>
  <li class="new"><b>Opal can't climb the tower stairs</b> on 2F ("I'm needed down here"). The stairs between 1F and 2F stay open to her.</li>
  <li class="new"><b>Apparate always takes Opal home.</b> Using it ends the fight and puts her back at her 1F spot. Outside 1F–2F it is the only strife move she has.</li>
  <li class="change"><b>Boulders upstairs are pushed by Alexis</b> (Rage, brute strength), since Opal can't go up. Opal still pushes the 2F boulder.</li>
  <li class="change"><b>The lost pet moves behind gaps (Isabela)</b> instead of a boulder, because it unlocks Chloe and must be reachable by the first characters who can go upstairs.</li>
  <li class="change"><b>The map cases on East 4F become Austine-only</b> (they were Opal or Austine).</li>
  <li><b>Party (designed, not built yet).</b> F next to a teammate you can switch to brings them along. TAB swaps who you control, and the one you leave waits where they stand, e.g. holding a plate. Opal can join the party on 1F–2F, but won't follow anyone up the tower stairs.</li>
</ul>
<h3>Questions for you</h3>
<ul class="q">
  <li>Opal's quest currently says "Win a battle". You mentioned defeating a certain number of enemies. Keep one win, or make it a count (e.g. 3)?</li>
  <li>Should Austine's speech play as a short dialogue when a new game starts, or is the arrangement enough?</li>
  <li>OK for Alexis to be the tower boulder-pusher? The alternative is to remove boulders from the towers.</li>
  <li>By "respawn downwards" I read "keep respawning". Tell me if you meant something else, e.g. each one comes back weaker.</li>
</ul>`;

export const NOTES = {
    base1: `
<h3>Purpose</h3><ul><li>Safe floor. No guards, chests or puzzles. Signs teach the controls.</li></ul>
<h3 class="new">Opening scene (proposed positions, arrows show facing)</h3>
<ul>
  <li><b>Austine</b>: centre, on the carpet at the foot of the grand stair, giving the speech.</li>
  <li><b>Opal and Tyson</b>: side by side in the front row, looking straight at Austine. You start as Opal here.</li>
  <li><b>Victor</b>: close to the centre but a step further out.</li>
  <li><b>Isabela</b>: with the group on the left. <b>Chloe</b> is between Isabela and Nicholas.</li>
  <li><b>Nicholas</b>: alone against the north wall, listening as an outsider.</li>
  <li><b>Alexis</b>: alone, leaning on a pillar on the far east side.</li>
</ul>
<h3>Current layout</h3><ul><li>A long hall with a carpet cross, pillar rows and alcoves. The grand stair is north-centre.</li>
<li class="q">The alcoves were spawn nooks. With everyone gathered, they could become the dreamers' beds (decoration). OK?</li></ul>`,
    base2: `
<h3>Purpose</h3><ul><li>Opal's whole tutorial. Every puzzle lesson here is optional, except that the 2F guards are how she finishes her fight quests.</li></ul>
<h3 class="new">Proposed</h3><ul>
  <li>6 guards (green rings): 2 in the south-west gallery, 1 in the west hall, 2 pacing the plaza, 1 in the east hall. They respawn until Opal's quests are done.</li>
  <li>Red crosses: the tower stairs refuse Opal.</li></ul>
<h3>Built lessons</h3><ul>
  <li>West: Opal pushes the boulder onto the plate, the gate opens, and she gets the puzzle piece.</li>
  <li>East: the lever opens the east hall (3 gates). The closets preview each character: rubble (Alexis), growth (Chloe), the party plate (two people), a seal (Austine), a target over a pit (Nicholas), a 7-tile gap run (Isabela) and a 7-tile miasma run (Tyson). Each holds a little grist.</li></ul>`,
    west3: `
<h3>Built</h3><ul>
  <li>Statue gallery with 2 patrolling guards. HB boss in the throne hall (north), before the stair chamber, which is blocked by rubble (Alexis).</li>
  <li>Shield room (east): a boulder onto the plate opens the shield of valor.</li>
  <li>Conservatory (north-west) behind dead growth: grist (Chloe).</li></ul>
<h3 class="change">Changes for "Opal stays below"</h3><ul>
  <li>The pet room (west) loses its boulder door and gets a 7-tile gap bridge (Isabela). The rescue unlocks Chloe.</li>
  <li>The shield-room boulder is pushed by Alexis.</li>
  <li>HB is reachable without any ability, so whoever comes up first can fight it (unlocks Alexis).</li>
  <li>Rename to "Statue Gallery"?</li></ul>`,
    west4: `
<h3>Built</h3><ul>
  <li>Arrival room sealed by rubble. Alexis smashes out.</li>
  <li>Armory (west) behind rubble: heroic sword (Alexis).</li>
  <li>Drill yard (south-east, two people): one stands on the plate, the yard gate opens, the other walks in and pulls the lever, and the stair corridor stays open for good.</li>
  <li>Miasma corridor (north-west, Tyson) leads to the lever that powers the East 4F stair gate.</li>
  <li>2 guards in the barracks halls.</li></ul>`,
    west5: `
<h3>Built</h3><ul>
  <li>The Queen's dead garden: hedges of dead growth. CD boss patrols the middle row.</li>
  <li>Greenhouse (north-west) behind growth: healing tool (Chloe).</li>
  <li>Vault (north): Chloe clears the growth to the lever (north-east), which opens the vault gate. The necessary item sits on an island in miasma that only Tyson can cross.</li>
  <li>East balcony: grist.</li></ul>`,
    east3: `
<h3>Built</h3><ul>
  <li>A ruined bridge hall over open sky.</li>
  <li>Stair up (north-east): Isabela fills an 8-gap causeway.</li>
  <li>Shrine (south-east): Isabela fills 6 gaps, and Nicholas shoots the lone target across the void to open its gate (zillian zillium).</li>
  <li>West island: grist. 2 guards on the causeways.</li></ul>`,
    east4: `
<h3>Built</h3><ul>
  <li>Library stacks and two reading rooms with sealed map cases.</li>
  <li>Archer's gallery (south-west): Nicholas shoots the target across the void, and the closet with the guidebook opens.</li>
  <li>Sealed reading room (north-east): Austine opens the seal for grist.</li>
  <li>Stair gate (south-east) needs <i>both</i> Tyson's West 4F lever and Austine's seal beside it.</li>
  <li>SS boss patrols the main hall, with 2 archagents.</li></ul>
<h3 class="change">Change</h3><ul><li>The map cases become Austine-only.</li></ul>`,
    skia: `
<h3>Built</h3><ul>
  <li>A ring walkway around the observatory well (Skaia glows in it in-game). A carpeted processional leads from the stair.</li>
  <li>Queen's study (north, two people): one holds the plate, the gate opens, Austine reads the seal, and the queen map is inside. The DD boss patrols the approach.</li>
  <li>Forge (west): Alexis smashes in, Isabela fills a gap into the anvil ring, and the final weapon is there.</li>
  <li>Boulder room (east): a boulder onto the plate gives grist.</li></ul>
<h3 class="change">Change</h3><ul><li>The boulder here is pushed by Alexis.</li></ul>`,
};
