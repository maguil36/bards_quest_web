// Round 3 plan text for render.mjs: the CD vault and Ability Amulet, the Chainway outside and the Far Tower.

export const ROUND3_INTRO = `
<h2 id="round3">Round 3: CD's vault, the Chainway and the Far Tower (1F and 2F built in the game; the rest proposed)</h2>
<div class="notes" style="max-width:1100px">
<h3 class="q">How we build this round: necessary parts first, then build around them</h3>
<ul>
<li><b>Focus:</b> the main building's <b>1F (Dreamer's Ground) and 2F (Practice Concourse)</b>. Every floor beyond them (the spire floors, the Chainway and the Far Tower) is <b>scaffolding for now</b>: rooms and stairs, contents later.</li>
<li><b>The necessary parts, built first:</b>
<ol>
<li><b>Four boss floors, one boss each:</b> East 4F <b>CD</b>, East 5F <b>DD</b>, West 4F <b>HB</b>, West 5F <b>SS</b>. (Now: HB is on West 3F, SS on East 4F, CD on West 5F, DD on East 5F.) Each boss's room is themed around them: <b>SS = the paperwork room</b>. Themes for CD, DD and HB are still open.</li>
<li><b>CD with a chest behind him</b> on East 4F: the Ability Amulet, Tyson only for now (revisit after the sylladex). CD only fights Tyson.</li>
<li><b>Semi-linear story, CD is the gate to the open world:</b> Opal, Alexis and Austine can only be obtained after CD is beaten, and unlocking Alexis and Austine in effect unlocks everyone else. Austine is locked behind the amulet too, so once CD is done the rest of the game basically opens up and finishes. Nicholas can come earlier if you win his 5-bullseye game.</li>
<li><b>HB is the hard alternative:</b> HB (West 4F) can be fought at the same stage as CD but is harder. Beating HB first can, in principle, unlock Alexis or Opal, who then help defeat CD.</li>
<li><b>SS is the final boss:</b> West 5F, a duel with <b>Austine alone</b>. Getting there needs every other dreamer to do something that takes them out of the picture (for example holding plates or doors open), so only Austine can push through. Austine is one of the weaker fighters, so this is meant to be hard. The mechanism that takes the others out is still to be designed.</li>
<li><b>The Compass to the Queen</b> (<code>queen_map</code>) stays <b>Austine's</b> last quest item and becomes the reward behind <b>SS</b> on West 5F.</li>
<li><b>Nicholas's new quest ending</b> (replaces the guidebook steps; see "Nicholas and the paperwork room" below).</li>
<li><b>The zillion Zillium chest</b> (Isabela's Axe of Zillyhoo) moves to the <b>Far Tower</b>.</li>
<li><b>Opal's quest steps 4 and 5</b> (built and tested).</li>
<li><b>Opal's second run teleport:</b> once Alexis has talked to her and she is playable again, Opal still teleports by clicking on screen, but she can land on any tile that has been <b>seen</b> (no line of sight needed at that moment), on any floor (now: line of sight, 1F and 2F only). Uses the "seen" record below.</li>
<li><b>Seen and unseen (all dreamers, being built now):</b> the game remembers every tile that has been in line of sight. Tiles not seen yet are drawn a little darker.</li>
<li><b>Plates:</b> the standard plate and Chloe's large plate, with the Derse emblem sprites (sprites drawn).</li>
</ol></li>
<li><b>Then, around them:</b> the plate puzzle that leaves Tyson to fight CD, the 1F/2F plate doors that open as more dreamers join, and finally the contents of the scaffolding floors. The East 4F and Far Tower drafts below are ideas for that later step, not things to build now.</li>
</ul>
<h3 class="new">Nicholas and the paperwork room (West 5F, SS's room)</h3>
<ul>
<li><b>Layout of West 5F:</b> the front is the <b>paperwork room</b>, with enemies and puzzles (contents to design later). Resolving them opens the way into the <b>back part of the tower</b>, where Austine faces SS one on one. The compass is the reward there. Anyone can be in the paperwork room, so Nicholas can do his steps there.</li>
<li>Nicholas's steps 1-3 stay as they are (talk, ask to switch, win the 5-bullseye target game, which unlocks him). The guidebook steps (find it, give it to Austine) are removed.</li>
<li><b>Steps 4 and 5 are optional.</b> They are not needed for Victor's "finish all other quests" step or the ending, so Victor's check must treat Nicholas's quest as done after step 3.</li>
<li><b>Step 4: "Find clues on the queen."</b> The quest log says exactly that and nothing more. SS's room is the paperwork room, full of documents and stacks of paper. As Nicholas, interacting with any of them completes step 4.</li>
<li><b>Step 5: "Destroy all relevant information" (0/5).</b> Nicholas goes from paper to paper. He doesn't read them. When he finds one of the five relevant orders, he destroys it and the count goes up (shown as 1/5, 2/5 ...). An ordinary paper gives a short "Not this one." A destroyed order is gone for everyone.</li>
<li><b>Anyone else reads out loud.</b> Any other dreamer who interacts with a paper reads what it says (for example "Opal reads: ..."). Most papers are useless, some are useful hints, and five are the orders.</li>
</ul>
<h4>The five orders Nicholas must destroy</h4>
<ol>
<li>"Signed order from the Queen: dispatch all agents to the archagents' quarters. Implemented and signed off by Archagent."</li>
<li>"Signed order from the Queen: top priority, kill Nicholas on sight, above all the other Derse dreamers. Implemented and signed off by Archagent."</li>
<li>"Signed order from the Queen: Isabela is to be captured, not killed. Any agents that fail this order will be killed. Implemented and signed off by Archagent."</li>
<li>"Signed order from the Queen: high priority, kill all other dreamers. Implemented and signed off by Archagent."</li>
<li>"Signed order from the Queen: location disclosed for the magic compass and the magic amulet. Send SS and CD to obtain ASAP. Implemented and signed off by Archagent."</li>
</ol>
<h4>Other papers (draft text: useless)</h4>
<ul>
<li>"Requisition form 7-B: one (1) replacement quill, black. Denied. Resubmit in triplicate."</li>
<li>"Memo: the break room kettle is for sanctioned tea only. Whoever keeps brewing licorice root: we know."</li>
<li>"Night shift roster: Agent 14, Agent 15, Agent 14 again (Agent 15 called in moody)."</li>
<li>"Complaint: the moon is too bright again. Forwarded to the Department of the Moon. No reply."</li>
<li>"Armory count: 400 spears. Recount: 398 spears, 12 hats. The hats are not regulation."</li>
<li>"Form 99-Q, application for a personal name. Status: pending."</li>
<li>"Notice: stop feeding the archive cats. They are getting ideas."</li>
<li>"Minutes of the weekly meeting. Item 1: the meeting ran long. Item 2: see item 1."</li>
<li>"Expense report: forty-two rubber stamps, one ink pad the size of a door. Approved by SS. Signed by SS. Stamped by SS."</li>
<li>"Lost and found: one left gauntlet, one right boot, one sense of purpose."</li>
<li>"Parade rehearsal schedule. Marching in place counts as marching."</li>
<li>"Draft letter: 'Dear Queen, regarding the minor incident with the chandelier...' The rest is crossed out."</li>
<li>"Performance review, Agent 7: shows up, stands there. Exemplary."</li>
<li>"Memo: hallway lamps are to be lit at dusk. It is always dusk. Light them."</li>
<li>"Recipe card: Derse dirt cake. Ingredients: dirt. Do not serve to prisoners. They like it too much."</li>
</ul>
<h4>Other papers (draft text: useful hints, true in the game)</h4>
<ul>
<li>"Field report: CD refuses every challenger but one, the Prospit dreamer with the fists. Keep that one away from the archive."</li>
<li>"Field report: HB has never lost a fight. Do not engage without a full squad."</li>
<li>"Maintenance note: walk away and the stones roll back where they started. A stone in a pit or on a plate stays put. Stop calling maintenance."</li>
<li>"Engineering note: the plates need weight. Something has to stand on them, not just walk past."</li>
<li>"Incident report: the small dreamer sat on the big plate with her pet and it held. The pet looked very pleased about it."</li>
<li>"Intercepted note: the quiet Derse dreamer reads the mind seals like a book, but only with that amulet on."</li>
<li>"Survey: a zillion Zillium sits in the Far Tower. Nobody has worked out how to carry it home."</li>
</ul>
<h3 class="new">World after this round</h3>
<pre style="background:#1f1630;padding:8px 12px;border:1px solid #3a2b55;font-size:12px;line-height:1.35">
           WEST SPIRE                  EAST SPIRE                         FAR TOWER (new)
   west5  Withered Vault (SS)   skia  Skia Observatory --door--> The Chainway (outside) --door--> far2 Moon Gallery
   west4  Collapsed Barracks    east4 Cipher Archive (CD)                                          far3 Bell Loft (roof) above
   west3  Boulder Gallery (HB)  east3 Broken Span                                                  far1 Undercroft below
   base2  Practice Concourse
   base1  Dreamer's Ground
</pre>
<h3 class="change">Quest changes</h3>
<ul>
<li><b>Ability Amulet</b> (the item's name in the game; it is the juju Austine reads seals with and lends to Chloe so she can heal) replaces the placeholder <code>necessary_item</code>. Austine's steps 3 and 4 become "Take the Ability Amulet from Courtyard Droll" (Tyson) and "Tyson gives it to Austine" (that still unlocks Austine). <b>Built (stage 4):</b> the amulet is CD's drop on West 5F, not a vault on East 4F; see the West 5F and East 4F notes below. Austine then owns it and can give it to Chloe, as now.</li>
<li><b>Built (stage 4):</b> the amulet is no longer a chest. Winning against Courtyard Droll on West 5F drops it on his tile for Tyson to pick up. He is the only one who fights him (others walk past). The old West 5F vault chest becomes a Tyson-only grist chest (700 Build), and the East 4F logic-puzzle chest becomes a grist chest (1200 Build).</li>
<li><b>CD moves</b> from West 5F to East 4F. <b>SS moves</b> the other way, to West 5F, so every spire still has one boss per floor. The East 4F hall gets an archagent where SS was.</li>
<li><b>Opal's quest gets steps 4 and 5</b> (being built now, separately from the map): 4 "Switch to another dreamer", 5 "Alexis talks to Opal". After her first three steps, once you leave her you can't play her again until Alexis has talked to her. Step 5 is the same talk that already calls off the spire guards.</li>
</ul>
<h3 class="new">The CD puzzle (East 4F), step by step</h3>
<ol>
<li><b>Getting in.</b> Isabela has rebuilt the East 3F span (as now). On East 4F two reading rooms hold the plates. The west room's door is a <b>mind seal</b> (anyone solves it). The east room is cut off by a <b>2x2 gap</b> (Isabela fills it, or anyone with Isabela following).</li>
<li><b>The plates (the last part).</b> The west room has <b>Chloe's plate</b> (large; only Chloe holds it, her pet on the tile with her). The east room has a <b>standard plate</b> (anyone). The vault gate opens only while both are held. A following party member is no weight, as with every plate, so each holder must be the player, a waiting party member, or simply left standing there. Tyson could hold the standard plate, but then nobody is left who can fight CD, so Isabela takes it.</li>
<li><b>CD.</b> Behind the gate, CD stands in the one-tile doorway of the vault. He never moves or chases, and he <b>only fights Tyson</b> (anyone else gets "CD only answers to Tyson"). The amulet chest is behind him, so beating him is the only way in.</li>
<li><b>Getting out.</b> A lever inside the vault latches a side gate open, so Tyson can never be shut in if a plate is let go.</li>
</ol>
<p>Chloe and Tyson are never on the same team, so one way through is: play Chloe with Isabela following → fill the gap, solve the seal → tell Isabela "Wait here" on the standard plate → Chloe stands on her plate → TAB to Isabela → ask Chloe to "Leave the team" (she stays on her plate) → Isabela fetches Tyson (same team), comes back and waits on the standard plate → TAB to Tyson → through the gate to CD.</p>
<h3 class="new">New things the game needs</h3>
<ul>
<li><b>Chloe's plate</b>: a plate with <code>only: 'chloe'</code>, the large plate sprite, held only by Chloe standing on it (as the player, waiting, or left there). Her pet always ends on her tile.</li>
<li><b>New plate sprites</b>: standard and Chloe's, each with a held (purple glow) state, using the Derse emblem.</li>
<li><b>A boss that stands still and picks its opponent</b>: <code>onlyFights: 'tyson'</code> (no patrol, SPACE: Fight like the 2F sentries).</li>
<li><b>Outside floors</b> (the Chainway and the Bell Loft): walkways and terraces over the starry void, using the same night-sky backdrop as the balconies, with chain posts (lamps) along the edges.</li>
<li>Four new floors in the world order: <code>skywalk</code>, <code>far2</code>, <code>far1</code>, <code>far3</code>. For now they are <b>scaffolding only</b>: rooms, stairs and a sign, no chests, guards or puzzles.</li>
</ul>
<h3 class="new">Decided since this draft (the floors above will be redrawn to match)</h3>
<ul>
<li><b>Why CD comes early:</b> beating CD is required before Opal, Alexis and Austine can be obtained. There is no late-game way around it. Nicholas can join earlier if you're skilled enough at his target game (now 5 bullseyes). Chloe and Isabela hold the plates, which leaves Tyson to fight.</li>
<li><b>The CD fight is Tyson alone.</b> Isabela is on a plate, Opal and Alexis can't have joined yet, and Nicholas is on the other team, so nobody can follow him in.</li>
<li><b>Why Tyson:</b> Tyson is strong against CD (battle tuning) and the story nudges him there. The plates do most of the enforcing.</li>
<li><b>Plates:</b> only two kinds. A <b>standard plate</b> (small, anyone) and <b>Chloe's plate</b> (large, almost the whole tile). No other dreamer-only plates. The art uses the Derse emblem (pentagon shield with two towers each side and a crown); held plates glow purple.</li>
<li><b>Chloe's plate:</b> held as soon as Chloe stands or waits on it. Her pet always follows her and, whenever she stops, ends on the same tile as her, so on the plate it is visibly there with her. No weight jokes.</li>
<li><b>No targets in puzzles.</b> Gates open from plates, levers and seals only; nothing is shot.</li>
<li><b>Base 2 and generally:</b> gates that used to be "this dreamer opens it" (now that party members lend their abilities) become standard pressure-plate doors. More plates open more doors as more dreamers unlock, so you sit new and old dreamers on them.</li>
<li><b>Name:</b> the new building stays the <b>Far Tower</b> (Moon Gallery, Undercroft, Bell Loft).</li>
<li><b>The Chainway</b> is reached only from Skia (East 5F), so the Far Tower comes late in the game, for now.</li>
<li><b>Amulet chest:</b> Tyson only for now. <b>Come back to this</b> after the sylladex feature is built, since that changes how items move between dreamers.</li>
</ul>
<h3 class="q">Questions for you</h3>
<ul>
</ul>
</div>`;

export const ROUND3_NOTES = {
  base2: `<p><b>Status: built in the game</b> (stage 3). Victor's door is a timed plate in the hall at 44U (1.2 s), not a timed plate in his room. The spire sentries stand on (0,15) and (63,15). The 2F sign text is the plan's.</p>
<h3 class="q">Step 2 draft: three puzzle rooms (warp room v6 checked by the solver; strength vault v4 from map.png; dreamer rooms v2 and the drill hall v1, not solver-checked yet; pet wing v3 being redesigned)</h3>
<ul>
<li><b>Pet wing (room 3), v2.</b> The pet sits in its cell at the top right. The cell gate opens while a boulder is on the <b>plate</b> in the main room. The pet's only way out runs left along the one-tile top corridor, past the <b>Derse agent</b> standing right outside its cell, over <b>hole 3</b>, down the left shaft over <b>holes 2 and 1</b>, and out by the door. The agent blocks that corridor (the pet cannot pass an agent that has not been beaten), so the fight cannot be skipped. The corridor is too narrow to warp into, so Opal has to fill the shaft holes first: push the stones up the left shaft into holes 2 and 1, walk up, then push the corridor stone right into hole 3, which brings her face to face with the agent. A third stone goes onto the plate. Solver: <b>32 pushes</b> at best (it was 14), no shortcut by warping, no way to get stuck for good, and (under the old reset stones) 79% of positions needed a reset. The stones are gone now: walking out of view resets the room (see <b>Boulder reset</b> below), so the soft-lock count needs a fresh run under the new rule. <b>Ways in:</b> Opal warps in through the door gap onto the open 3x3 just inside it ("warp in here"), or Isabela fills the gap. The pet still needs Isabela to fill the gap before it can walk out.</li>
<li><b>Strength vault (room 5), v4.</b> Redrawn from map.png (tested by hand). One doorway at 3V from the hall, no sign and no reset stones. 21 boulders; a hole at 5AB that opens the lower-left pocket; a row of five holes 7AD-11AD, with one more at 7AE; and <b>six chests</b>: rust 400 at 6W (the warm-up, two pushes in), quartz 1,600 at 14Y (the old prize, behind the boulder line on the right), diamond 1,600 at 14AC (lower right), and sulfur, shale and garnet 800 at 2AC, 2AD and 2AE (the lower-left pocket). Contents other than quartz are placeholders. <b>Warping:</b> from the doorway Opal can see 6Z and land on the open 2x2 at 6Z-7AA, past the first boulder line; if that should not be a way in, a wall or a boulder at 4X or 5Y closes the line.</li>
<li><b>Boulder reset (new rule, replaces the reset stones; built in the game).</b> Each boulder room is a <b>puzzle area</b> (<code>puzzleAreas</code> in the floor spec: room 2 is 2C-13J, room 3 is 16C-25J, room 5 is 0V-19AE). Whenever a puzzle area is completely off screen, every boulder of that room that is not on a plate and did not fall into a hole rolls back to where it started. Filled holes stay filled. A room gone wrong is fixed by walking away; there is nothing to press. A player who boxes themselves in with no way out has to restart: no safety net, by design. Room 4's levers reset the same way (out of view while unsolved).</li>
<li><b>Opal's warp room (room 4), v6: locked in until it's solved.</b> Your layout: eight 3x3 cells, 7 8 9 10 on top and 2 3 4 5 below, fixed bars in every gap, and the corridor with its four chests on the right. Opal sees from any cell into every other cell through the bars, and she can only land in a cell while the <b>bars in its middle</b> are open. Each cell's lever sits over its top middle tile, is named by the cell, and is pulled from inside that cell. Levers toggle. Each bar's label says when it is open: <span style="color:#9fe0ff">blue = needs these levers on</span>, <span style="color:#ff7a7a">red = needs these levers off</span>.<br>
<b>New in v6 (your notes):</b>
<ul>
<li><b>The way in</b> is from the intro room (the stair room, room 1), not the hall. A <b>shutter window</b> at C36 (between the intro room and cell 7, along your pink line) lets Opal warp into cell 7, the first room. At the start, cell 7 is the only cell the intro room can land in.</li>
<li><b>Lever 7 shuts you in.</b> Pulling it shuts the window and cell 7's own bars, so Opal can't leave the way she came or go back to undo it (until she steps out of cell 7 she can still pull it back off). It also opens the <b>X bars (4)</b>, which start shut, and shuts cell 5.</li>
<li><b>The door, gates 6 and 11 are solid doors</b>, so nobody can see (or warp) in from the hall or into the corridor; the hall is no longer a way in.</li>
<li><b>The door lever</b> in the corridor opens the door, every bar in the maze (the middle bars, the fixed bars between the cells and the window) for good: the puzzle is solved, so the whole room becomes a walk-through, in and out by the door or the window.</li>
</ul>
<table class="items"><tr><th>Bars</th><th>Open when</th></tr>
<tr><td>window (intro room ↔ cell 7)</td><td>7 off</td></tr>
<tr><td>7 (the first room)</td><td>7 off (open at the start)</td></tr>
<tr><td>8</td><td>10 on</td></tr>
<tr><td>9</td><td>3 on</td></tr>
<tr><td>10</td><td>9 on and 3 off</td></tr>
<tr><td>11 (cell 10 to the corridor, solid door)</td><td>2 on</td></tr>
<tr><td>2</td><td>8 on and 9 off</td></tr>
<tr><td>3</td><td>4 on and 8 off</td></tr>
<tr><td>4 (X: starts shut)</td><td>7 on</td></tr>
<tr><td>5</td><td>7 off (open at the start)</td></tr>
<tr><td>6 (cell 5 to the corridor, solid door)</td><td>7 on</td></tr>
<tr><td>1 (the door, solid)</td><td>the door lever (one way); it also opens every bar in the maze</td></tr></table>
<b>The catch:</b> at the start cells 7 and 5 are open, and cell 5 sits next to exit 6. But exit 6 opens only with lever 7, and lever 7 shuts cell 5: the exit is open exactly when you can't reach it. Lever 5 does nothing; it's a decoy.<br>
<b>The way through</b> (13 pulls): from the intro room warp into 7, lever 7 on (shut in; bars 4 open); 4, lever 4 on (cell 3 opens); 3, lever 3 on (cell 9 opens); 9, lever 9 on; back to 3, lever 3 off (cell 10 opens); 10, lever 10 on (cell 8 opens); 3, lever 3 on; 8, lever 8 on (cell 3 shuts); 9, lever 9 off (cell 2 opens); 2, lever 2 on (exit 11 opens); 8, lever 8 off; 9, lever 9 on; 3, lever 3 off (cell 10 opens). Warp into 10 and walk through exit 11 into the corridor: the door lever, the mercury 800 chest and three 600 chests (amethyst, garnet, cobalt). Levers 8 and 9 near the end can swap.<br>
<b>Tempting wrong moves:</b> going for cell 5 and exit 6 (lever 7 shuts cell 5); turning 3 off while 9 is off (cell 10 stays shut, cell 9 shuts); pulling 8 before 9 is back off (cell 2 needs 9 off).<br>
<b>Solver</b> (real sight lines through the bars, landing only on an open middle, the window open only while lever 7 is off): 304 reachable positions, every one can still finish (0 soft locks). The shortest is 13 pulls, unique apart from swapping 8 and 9, and every solution starts with lever 7.</li>
</ul>
<h3 class="q">Step 2 draft: inside the dreamer rooms (v2, from your notes)</h3>
<p>Each dreamer room is 6 x 9 behind its door puzzle (the door puzzles below stay as they are, so opening a door can still take help). <b>A dreamer's room answers only to its dreamer:</b> inside, only the room's own dreamer's verbs work (played, or lent while they follow); any other dreamer's push, smash, gap or amulet read does nothing, and the chests need that dreamer. Rooms with a puzzle that can go wrong (Alexis, Isabela, Chloe) reset when they are out of view, like the boulder rooms. Opal's rooms are 4 (warp) and 5 (strength), above.</p>
<ul>
<li><b>Tyson: the wardens' patrol</b> (top right, 56C-61J; door 58K behind his two plates). No new verb. Three <b>archagent wardens</b> (level 80, 850 HP: not meant to be fought) walk back and forth along rows I, G and E. A guard only sees straight ahead, the way it walks, so you wait in a side gap and cross a lane behind its warden. Route: from 58J, when the row I warden has passed col 58 going away, cross into the gap 58H. In row G, step out behind that warden and walk right to 60G, up into the gap 60F. In row E, cross behind the last warden to 57D (<b>uranium 1,200</b> at 56C) or 61D (<b>tar 1,200</b> at 61C). Each lane is short, so a warden turns round soon: the timing is the puzzle.</li>
<li><b>Alexis: rocks on plates</b> (41W-46AE). Five rocks sit on pressure plates; a rock's weight holds its plate down, and smashing it lets the plate up for good. The gates read the plates: <b>42X</b> (left wing) opens once rock A (41W) is gone; <b>45X</b> (right wing) needs B (46W) gone and C (41AA) still there; <b>43AD</b> (the prize) needs C and D (46AC) gone and E (43X) still there. Rock E sits right under the door and looks like the way on. <b>Solution:</b> smash B, go down the right wing, smash D (<b>caulk 400</b> at 46Y on the way), come back, smash A, go down the left wing, smash C: 43AD opens to <b>marble 1,600</b> at 44AE. <b>Wrong rocks:</b> C before D shuts the right wing for good; E at all keeps the prize shut. Either way, walk out and the rocks re-form: redo the puzzle. She can never be shut in (a wrong rock only closes a door ahead of her).</li>
<li><b>Austine: hand or auto</b> (48W-53AE). Three seals block the corridor: a Plus Lock at 50X, a Cross Lock at 50AA and a Saltire Lock at 50AD, all easy by hand. In his room SPACE always opens the puzzle; the amulet's auto-solve button still works there, but <b>how a seal was opened picks the side door</b>. Solved by hand opens the left door (49Y, 49AB) to an easy fight: a guard at half HP, then one guard. Auto-solved opens the right door (51Y, 51AB) to a hard one: an agent with two guards, then an archagent with two agents. The same chest waits either way (<b>iodine 600</b> at 48Z or 53Z, <b>chalk 1,000</b> at 48AC or 53AC). The last seal opens <b>mercury 1,600</b> at 50AE. Doing the puzzles is the easy road; skipping them costs you in fights.</li>
<li><b>Nicholas: the firing line</b> (34W-39AE). No puzzle: four fights of <b>four guards</b> each (all at about a third of their HP), standing in the gaps of a switchback at 39X, 34Z, 39AB and 34AD and facing the way you come, so none can be skipped. A room to shoot your way through, for <b>gold 1,600</b> at 39AE.</li>
<li><b>Chloe: one pet, two pockets</b> (27W-32AE). SPACE at a pet flap sends her pet to the plate in that pocket, where it holds the plate down. SPACE at a flap again calls it back, but a called pet comes back only through a flap of its own pocket on her side. Pocket A is a shaft (col 31) with its plate at 31AA and flaps from all three rooms (31X from the hall row, 30Z from the middle room, 30AD from the lower room). Pocket B (29AB) has flaps from the middle (29AA) and lower (28AB) rooms only. Plate A opens <b>28X</b> (hall row to the middle room) and <b>29AE</b> (the chest); plate B opens <b>27AA</b> (middle to lower). <b>Solution:</b> pet into A from 31X, walk through 28X; call it back (28X shuts behind you), send it into B from 29AA, walk through 27AA; call it back, send it into A from 30AD: 29AE opens to <b>ruby 1,200</b> at 30AE. Getting out is the same dance in reverse (B from 28AB, A from 30Z, A from 31X). Put the pet where it can't come back to you and you walk out to reset the room.</li>
<li><b>Isabela: bridges that fall</b> (20W-25AE, over open sky). Two levers break her bridges once she reaches them, and lower new bridge frames elsewhere, so she rebuilds into new parts of the room. In from the door (22V): bridge 22X and 22Y to the island at 22Z; pull <b>L1</b> (23AA). Those two bridges fall away for good, and gate 24Z opens. Bridge 25AA and 25AB to 24AC: <b>iodine 800</b> at 25AD; pull <b>L2</b> (24AD). Those two fall too, and frames drop in: build across 21AC-23AC to <b>ruby 800</b> at 20AD, then up the west side (20AB to 20W, 21W) back to the door. 14 bridges, 140 Build grist; she can always click more, so she can't be stranded.</li>
<li><b>Victor: the long way round</b> (55W-60AE). His door (57V) is opened by a timed plate in the hall at 44U: it holds the door open for 1.2 seconds. Victor walks from the plate to the door in time (quarter-speed timers give him 4.8 s against about 3.5 s of walking); a dreamer running cannot (about 1.7 s). <b>New verb (Time): timed plates.</b> A timed plate keeps its gate open for 2 seconds after you step off; for Victor, time runs at a quarter speed, so he gets 8. The plate at 55W and the gate at 55AD are at the two ends of a 24-tile switchback: about 6 seconds at a walk, so only Victor makes it. Tune the 2 seconds against the run speed when it is built. <b>Amethyst 1,200</b> at 56AE.</li>
</ul>
<h3 class="q">Room 2: the drill hall (proposal, drawn)</h3>
<p>The one room where <b>borrowed verbs do work</b>, the opposite of the dreamer rooms, so the floor teaches party play (followers lend their verbs; "Wait here" holds plates). Two stations, a boulder plate and a mind seal; the vault gate at 7E opens when both are done, for <b>amber 800</b> and <b>chalk 800</b> at 7C and 8C (anyone).</p>
<ul>
<li><b>Space:</b> Opal pushes the boulder at 12D down three tiles, from 12C, onto the boulder plate at 12G. A wrong push fixes itself when you walk away (the room is a puzzle area).</li>
<li><b>Blood and Mind:</b> Isabela fills the gap at 12J, then the seal at 13J is solved (Austine reads it with the amulet).</li>
</ul>
<p>Guards: the sentry at 7J watching the doorway, and a <b>drill patrol</b> walking row H (3H-12H) between the stations. Other ideas, if you'd rather: (a) a quiet room with a save point and an alchemy bench, no enemies; (b) a guard barracks where sleeping guards wake if you step into their sight, with loot for sneaking.</p>
<h3 class="q">New mechanics these rooms need (to build in the game)</h3>
<ul>
<li>Dreamer rooms answer only to their dreamer (only that dreamer's verbs inside, played or lent while they follow; chests need the dreamer).</li>
<li>Rocks on plates (<code>r</code>, <code>rockPlates</code>): a rock holds its plate down until smashed. Gates read plates both ways (<code>opens</code> / <code>closes</code>). The rocks re-form when the room is out of view.</li>
<li>Seals that report how they were opened (<code>byHand</code> / <code>auto</code> signals), and SPACE in Austine's room always opening the puzzle (auto-solve is a button in it).</li>
<li>Squads of four weakened guards (<code>squadHp</code>, <code>leaderHp</code>); the squad check (only the pet wing has one) must allow Nicholas's and Austine's rooms.</li>
<li>Pet flaps (<code>f</code>): Chloe sends her pet to a pocket's plate and calls it back through a flap on her side; the pet counts as weight.</li>
<li>Bridges a lever breaks (<code>x</code>, <code>fragileGaps</code>) and bridge frames a lever lowers (<code>y</code>, <code>frames</code>).</li>
<li>Timed plates (<code>timed</code> seconds), quarter speed for Victor.</li>
<li>From room 4: levers that toggle, gates that open while a lever is off (<code>closes</code>), <code>alsoOpens</code>, solid doors, the shutter window, fixed bars and the one-way door lever. From room 5: puzzle areas (built).</li>
</ul>
<h3 class="new">Step 1: scaffolding at 64 x 32 (was 66 x 22)</h3>
<p>You arrive at the <b>back</b> (up from 1F) and work <b>forward</b>. Everything opens straight onto the main hall (one room deep).</p>
<ol>
<li><b>Arrival</b> (back, centre), up from 1F. A sign. Its carpet runs on down (31K-32O) into the hall's carpet.</li>
<li><b>The drill hall</b> (back, west; was "boulders and holes"). Proposed: the party room, where borrowed verbs work. See "Room 2" above.</li>
<li><b>The pet's wing</b> (back). The lost pet's cell, the boulder plate and the agent watching it. As now.</li>
<li><b>Dreamer rooms</b> (eight, one per dreamer). Each door is a small puzzle that shows off <b>that dreamer's own ability</b>, so opening it teaches what they do. Roughly in the order they join: <b>Opal</b> and <b>Tyson</b> at the back (east), then <b>Isabela, Chloe, Nicholas, Alexis, Austine, Victor</b> along the front. Grist and small rewards inside. These replace the old "only this dreamer" closets and the early two-dreamer rooms.
<p><b>Two kinds of plate</b> (for every floor): a <b>hold plate</b> opens its door only while something stands on it. A <b>lever plate</b> flips a lever when held, and the lever keeps the door open; pull the lever back to shut it again.</p>
<ul>
<li><b>Opal</b> (the large room): her <b>warp puzzle</b>. The door is barred; she teleports in through the bars, works through the room by teleporting, and pulls the lever at the very back, which opens the door. Her <b>strength puzzle</b> is room 5 (the strength vault). Together they get the player used to both halves of her toolkit.</li>
<li><b>Tyson</b> (small room): two lever plates in front of the door. Hold both at once (you on one, a dreamer told to "Wait here" on the other) and the lever keeps the door open. Followers still count for nothing on plates, as now.</li>
<li><b>Isabela:</b> a gap in front of the door. She builds across it.</li>
<li><b>Chloe:</b> her large plate right beside the door, a lever plate. Chloe (with her pet) steps on it once and the door stays open.</li>
<li><b>Nicholas:</b> three hold plates, outside Opal's, Isabela's and Chloe's doors. All three must be held at the same time while someone else walks in, so it takes four dreamers.</li>
<li><b>Alexis:</b> rubble blocks the doorway. She smashes it.</li>
<li><b>Austine:</b> a mind seal on the door. With the amulet he reads it at once (anyone else solves it by hand).</li>
<li><b>Victor:</b> his door (57V) is opened by the timed plate at 44U in the hall, a 1.2 second hold (see Victor above).</li>
</ul></li>
<li><b>Strength vault</b> (front, west): <b>Opal's strength puzzle</b>, pushing stones (the boulder puzzle, as now). Her warp puzzle is her room in 4.</li>
<li><b>The main hall</b>, east to west. Patrols walk it, as now.</li>
<li><b>Spire stairs</b> (both ends, middle). Guarded until Opal's quests are done, as now.</li>
</ol>
<h3 class="q">Step 3 draft: enemies on 2F (v4, 28 on the floor, plus the two spire sentries)</h3>
<p>Guards (level 50, 450 HP, slow in battle) do most of the work, so every hall fight is one guard and a careful player can sneak past most of them. The patrols are placed to lean on the puzzles: plates you hold while one passes, doors you time, and Opal's teleport, which a watching guard blocks. A guard sees only the player: dreamers told to "Wait here" are never caught. The stair room you arrive in from 1F stays clear.</p>
<table class="items"><tr><th>Who</th><th>Route</th><th>What it does to the puzzles</th></tr>
<tr><td>West door patrol (guard)</td><td>Row L, 5L to 24L and back</td><td>Walks past the drill hall's door (7K) and the pet wing's gap (20K): time your way in.</td></tr>
<tr><td>North lane (guard)</td><td>Row N, 6N to 29N</td><td>As before: the first fight most players meet.</td></tr>
<tr><td>West carpet loop (guard)</td><td>10O, 34O, 34R, 10R</td><td>Was the whole carpet; now the west half.</td></tr>
<tr><td>East carpet loop (guard; was the hall agent)</td><td>36O, 58O, 58R, 36R</td><td>The east half's loop. Agents on 2F only guard the pet and stand in the special rooms (Tyson's and Austine's).</td></tr>
<tr><td>North lane east (guard, new)</td><td>Row N, 33N to 57N</td><td>Picks up where the north lane stops, at the arrival carpet: you step off the carpet into one lane or the other.</td></tr>
<tr><td>Carpet runner west (guard, new)</td><td>Row P on the carpet, 6P to 56P</td><td>Runs the carpet the other way from the first runner, so the carpet is never safe for long.</td></tr>
<tr><td>Far-west sweeper (guard, new)</td><td>Column 12, 12L to 12U</td><td>Cuts the hall beside the drill hall's door and the west door patrol's lane.</td></tr>
<tr><td>Middle sweeper (guard, new)</td><td>Column 40, 40U to 40L</td><td>Cuts the hall between Nicholas's and Alexis's doors; meets the door patrol at the warp room's end.</td></tr>
<tr><td>South lane west (guard, new)</td><td>Row S, 5S to 18S</td><td>Covers the west end by the strength vault and the west spire, where the south lane stops.</td></tr>
<tr><td>Carpet runner (guard)</td><td>Row Q on the carpet, 58Q to 21Q</td><td>Crosses both loops; the hall's main timing problem.</td></tr>
<tr><td>South lane (guard)</td><td>Row S, 20S to 58S</td><td>Walks past every dreamer door. Holding Nicholas's plates (20U, 31U) or Tyson's means a guard passing behind you.</td></tr>
<tr><td>West sweeper (guard)</td><td>Column 26, 26L to 26U</td><td>Cuts the hall north to south beside Isabela's and Chloe's doors and Chloe's lever (27U).</td></tr>
<tr><td>East sweeper (guard)</td><td>Column 52, 52U to 52L</td><td>Cuts the hall beside Austine's seal door (50V).</td></tr>
<tr><td>East door patrol (guard)</td><td>Row L, 37L to 56L</td><td>Passes the warp room's door (46K) and Nicholas's plate (44L), and turns right beside Tyson's two plates (58L, 58M). While it watches Opal she cannot warp.</td></tr>
<tr><td>Drill hall sentry (guard, standing)</td><td>7J, looking down at the doorway</td><td>Teaches sight lines: slip past along the wall.</td></tr>
<tr><td>Drill patrol (guard)</td><td>Row H in the drill hall, 3H to 12H</td><td>Walks between the three stations; a boulder push or a plate hold happens with it near.</td></tr>
<tr><td>Pet wing agent (agent and two guards at 40%)</td><td>Standing at 23C</td><td>The floor's set fight, as planned; it can't be skipped.</td></tr>
<tr><td>Three wardens (archagents)</td><td>Back and forth along rows E, G and I of Tyson's room</td><td>Not meant to be fought: wait in a side gap, cross behind them.</td></tr>
<tr><td>Four squads of four guards (about a third of their HP)</td><td>Standing in Nicholas's room</td><td>His room is the fight room.</td></tr>
<tr><td>Austine's side rooms (four)</td><td>Standing behind the hand and auto doors</td><td>By hand: a guard at half HP, then a guard. Auto-solved: an agent with two guards, then an archagent with two agents.</td></tr>
<tr><td>Spire sentries (guards, as in the game now)</td><td>Standing on both spire stairs (0P up to west3, 63P up to east3)</td><td>The spires stay shut until Opal's part is done; after that they stand only while you play Opal, until Alexis has talked to her. Beat one and another walks in (map/mapSentries.js).</td></tr>
</table>
<p><b>No enemies</b> in the warp room (4), the strength vault (5) or the dreamer rooms other than Tyson's, Nicholas's and Austine's: they are puzzle rooms, and room 4 locks Opal in (a fight lost inside would leave her outside with the window shut). Whenever Opal is outside room 4 while it is unsolved (a lost fight, a reload, switching characters), its levers go back to the start, the same way the boulder rooms reset.</p>
<p><b>Tuning:</b> a careful player fights 3 to 6 guards here; a careless one meets 12 or more. If solo Opal struggles, drop the two carpet runners and the far-west sweeper first; if the hall feels empty, give the south lane a second guard half a lap behind.</p>`,
  base1: `<h3 class="new">Step 1: the explanation floor (64 x 32)</h3>
<p><b>Status: built in the game</b> (stage 3). The boulder lesson has a puzzle area (the old rune stone is gone: loose boulders roll back when you walk away). Levers toggle. The sign texts are in <code>map/floors/base.js</code>.</p>
<p>1F is where every obstacle and ability is <b>explained</b>: each one is on display with a clear sign beside it saying exactly how it works. 2F is where you then <b>use</b> them. Still one large open hall with eight tiny alcoves, the grand stair at the back and decorative entrance doors at the front. Safe: no guards.</p>
<ol>
<li><b>Opening scene</b> (west end): Austine's speech, as now. The control signs.</li>
<li><b>The middle of the hall</b>: the open-floor stations.
<ul>
<li><b>Boulders, a hole and a rune stone</b> (back): push the stone into the hole; the rune stone puts them back.</li>
<li><b>Chests</b> (front): one anyone opens, one only Isabela opens.</li>
<li>Signs for <b>guards</b> (none come down here), <b>followers lending their abilities</b>, and the <b>darker unseen places</b>.</li>
</ul></li>
<li><b>Prospit transport pad</b> (east end), decoration.</li>
</ol>
<h3 class="new">The eight alcoves (one obstacle at each mouth, a sign beside it)</h3>
<ul>
<li>Back: <b>rubble</b> (Alexis), <b>mind seal</b> (logic puzzle, or Austine with the amulet), <b>gate and lever</b>, <b>Opal's barred alcove</b> (warp in through the bars, pull the lever inside).</li>
<li>Front: <b>hold plate</b> (open only while held), <b>lever plate</b> (flips a lever that keeps it open), <b>Chloe's plate</b>, and the <b>gap and island</b> (bottom right: a gap across the mouth; Isabela fills it, Opal warps onto the island).</li>
</ul>
<p>Opal warps through bars, so any gated alcove she could land in would let her skip its puzzle. Only the two back corners (<b>rubble</b> and <b>Opal's barred alcove</b>) are 4 x 3; the other six are 4 x 2, too shallow for her <b>3 x 3 landing</b>. Rubble and seals block her sight anyway. <span class="q">The island is now 4 x 2 too, so she can't warp onto it (open question).</span> Every display can be tried here safely, but the real practice is on 2F. The sign texts are drafts in the plan file.</p>`,
  east4: `<h3 class="new">Step 1: scaffolding (what each part of the floor is for)</h3>
<p>Who gets here: at this point in the story the team is <b>Isabela, Chloe and Tyson</b> (plus Nicholas if you won his game). Opal, Alexis and Austine come after CD. The stair up from East 3F needs Isabela, as now.</p>
<p><b>Sizes:</b> tower floors (both spires) are square, <b>32 x 32</b>. The main building's floors (1F and 2F) grow to <b>64 x 32</b> so the towers are exactly as tall as the main floors (their scaled-up proposals come next). <b>Rule:</b> every room opens straight onto the hallway: one room deep, never a room behind a room.</p>
<p>The floor is split down the middle by the hallway, top to bottom. You come in on the far left and leave up the stair on the far right, behind CD.</p>
<ol>
<li><b>Entrance</b> (far left, middle), up from East 3F. Safe, with a sign. A corridor runs east to the hallway.</li>
<li><b>The hallway</b> (top to bottom). Every room opens off it. Patrols go here (step 3).</li>
<li><b>Chloe's plate room</b> (north-west). The first part of the puzzle is inside this room, in front of her large plate (step 2). Chloe waits on it with her pet.</li>
<li><b>Standard plate room</b> (north-east). The second, shorter puzzle part is inside, in front of the plate (step 2). Isabela waits on it.</li>
<li><b>CD's room</b> (far right, middle). Its front door is a gate that opens only while both plates are held. <b>CD</b> stands where the front corridor meets the room and blocks both the <b>amulet chest</b> (Tyson only) and the <b>stair up to Skia</b>. He only fights Tyson, alone. A lever opens the back door onto the hallway, so Tyson is never shut in if a plate is let go. The stair also needs Alexis and Isabela, so going further up waits until after CD.</li>
<li>to 11. <b>Side rooms</b> (six), each opening onto the hallway. Optional, later (loot, hints, maybe more puzzles).</li>
</ol>
<p class="q">Still open: CD's theme for this floor (the floor is the "Cipher Archive" now).</p>
<h3>Next steps for this floor</h3>
<ol><li>Scaffolding (this).</li><li>Puzzles: the first part (room 3) and the second part (room 4).</li><li>Enemies: patrols in the hallway and rooms.</li><li>Theme, loot and signs.</li></ol>`,
  skia: `<h3 class="new">What changes</h3><ul>
<li>A one-tile bridge runs east from the observatory ring over open sky (row 11) to a door (40,11) out onto <b>the Chainway</b>. Everything else is unchanged.</li></ul>`,
  west5: `<h3 class="change">What changes</h3><ul>
<li>The boss is <b>SS</b> instead of CD (same patrol and squad).</li>
<li>Built (stage 4): the <code>necessary_item</code> chest is a Tyson-only grist chest (700 Build). Tyson's item is the Ability Amulet, which Courtyard Droll drops when beaten.</li></ul>`,
  skywalk: `<h3 class="new">Outside: a causeway between the towers (scaffolding)</h3><ul>
<li>A three-tile causeway on chains over the void, from the Skia door (west) to the Far Tower door (east), with a lookout north and a platform south. Chain posts line the edges.</li>
<li>Empty for now: no chests, guards or puzzles. (The old target gate is gone: no targets in puzzles.)</li></ul>`,
  far2: `<h3 class="new">Far Tower 2F: the entrance hall (scaffolding)</h3><ul>
<li>Entered from the Chainway door on the west. Stairs up to the roof and down to 1F. Empty for now.</li></ul>`,
  far1: `<h3 class="new">Far Tower 1F (scaffolding)</h3><ul>
<li>Stair up to 2F. Empty for now.</li></ul>`,
  far3: `<h3 class="new">Far Tower 3F: the roof (scaffolding)</h3><ul>
<li>An open roof terrace over the void (outside) around the bell room. Stair down to 2F. Empty for now.</li></ul>`,
};
