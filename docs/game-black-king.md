# Fight the Black King: game spec

Status: **in progress on branch `black-king`.** A 3D third-person hack and slash played as Alexis on Skaia. Feel target: Bayonetta, Devil May Cry and Metal Gear Rising. This demo is twelve waves of enemies on comic page 1-15; the map, its encounters and the Black King come later.

Movement, timing, weapons and squads as they are now: [`game-black-king-feel.md`](game-black-king-feel.md) (it wins over the others). Combat rules and enemy moves in detail: [`game-black-king-rework.md`](game-black-king-rework.md). Animations: [`game-black-king-animation.md`](game-black-king-animation.md). Module contracts: [`game-black-king-contracts.md`](game-black-king-contracts.md). The board, its hills and statues, the waves and the sylladex in the fight: [`game-black-king-field.md`](game-black-king-field.md). Landscape and Blender: [`game-black-king-skaia.md`](game-black-king-skaia.md).

All numbers here are starting values. They live in `data/`, and the user tunes them. "Default" marks a choice the user has not made explicitly.

## 1. Decisions

| Topic | Decision |
|---|---|
| Page | Chapter 1, page 15, "Fight the Black King". `gameType: 'black-king'` |
| Location | `public/games/black-king/`, plain ES modules, no build step |
| Engine | Three.js (WebGL2), vendored into `vendor/`. Its addons import three by relative path, so no import map is needed |
| Characters | Stick figures for now. The user makes the models; we make the animations |
| Weapons | Always all 7: whip, polearm, dual knife, RPG, bow, ball and chain, axe. An 8th, her bare hands, only while one of them is missing (axe thrown, no shots left), and all she has while a card is in her hands. The Switch game is linear, so nothing is read from its save |
| Music and sound | Dummy files at final paths; the user replaces them |
| Input | Keyboard and mouse, and controller. No touch controls |
| Dodge, in Tempest Tonic only | Shift or B, for 3 Rage (free in debug mode) |
| Invincibility | Switched off for now (`KIT.invincible` in `data/kit.js`). The Rage perk makes her invincible (cannot be damaged). She is not invisible and enemies still see her |
| Losing | Restart the current wave (default) |
| Healing | Outside waves only, by spending Rage: a full bar restores half her health (358, as in the Switch game). No free heal between waves, and none from an Abuse |
| Winning | After the last wave, post `gameComplete` to the comic page |

## 2. Controls

These are the default keys. `data/controls.js` is the one table that names them, and the player can change most of them in Settings, Controls. Fixed: Esc, 1 to 8, LT and Start.

| Action | Keyboard and mouse | Controller |
|---|---|---|
| Move / camera | WASD / mouse | Left stick / right stick |
| Ninja run (needs Rage) | Double-tap a direction and keep holding it | Hold RT |
| Light / heavy (Aggrieve); hold to charge or aim | Left click / right click | X / Y |
| Jump | Space | A |
| Zero gravity | Double-tap Space and hold; the same double tap again stops her | Double-tap A and hold |
| Avenge: parry | Move toward the attacker and left click on the red glint | Left stick toward the attacker and X |
| Hold in the air: slow the fall. In Tempest Tonic: dodge | Shift or B | RB |
| Abuse; take arrows, a card or the thrown axe back (Annihilate in Raucous Ritardando) | F, then mash light and heavy | B, then mash X and Y |
| Sylladex: fetch a card, then eat or throw it; hold to put it back | G | LB |
| Antagonize | R | D-pad up |
| Alternate | 1-7 (8: bare hands, while a weapon is missing), or wheel. Not with a card in her hands | Hold LT + right stick; tap LT for next |
| Open the stats window (pauses) | E | Back |
| Open the controls page (pauses) | C, from Settings or the fight | none: from Settings |
| Open the quest log (pauses) | Q, from Settings or the fight | none: from Settings |
| Anthem | Hold Z, then 1-5 | D-pad left, then pick |
| Extend fraymotif (costs Rage) | X | D-pad right |
| Invincibility (costs Rage), switched off for now | V | D-pad down |
| Lock on | Middle click or Tab | Right stick click |
| Heal (between waves, costs Rage) | Hold F | Hold B |
| Settings (pauses) | Esc, or the gear at the top right | Start |

Never bind Ctrl: Ctrl+W closes the tab. Inputs are buffered for 0.15 s.

**Settings** (`ui/menu.js`, panel from `shared/settingsPanel.js`) is the one menu both games use: the title and X, Resume, Fullscreen (or Exit fullscreen), then Controls (C), Stats (E) and Quests (Q) in one row, the music and sound effects sliders, and Reset game at the bottom (asks first, then a new fight at wave 1; quests, keys and volumes stay). A page opened from Settings goes back to Settings, with the focus on its button; one opened from the fight goes back to the fight.

**Controls** (`shared/controlsPanel.js`, the table in `data/controls.js`) is a page of its own, reached with C or from Settings: every key and controller button. Click one and press the new one; a key in use swaps. Reset controls puts the defaults back.

**Stats** (`ui/window.js`, E in the fight or from Settings) is the Switch character window with the Switch game's six pages (keys 1 to 6):

| Page | Holds |
|---|---|
| Stats | five bars: health, Rage, Anthem, guard and timing, each with how full it is. Picking one (hover, arrows, stick) shows under them what fills it, what it is used for with which key and at what cost, and how it is lost (`statBars` in `ui/pageData.js`). On the left the wave and the current quest |
| Strife Options | the six options and what their controls do |
| Fraymotifs | the five, with the Switch game's lightning on hover, and what each does |
| Sylladex | the Switch game's own page for Alexis, on the deck as it is in the fight: fetch, use, drop and captchalogue work |
| Strife Portfolio | the combo page: pick a weapon, see its facts, its combos with their damage and, right under it, a tag for each condition they inflict (no explanations), and its Links |
| Grist | the Switch game's own page, with the grist she holds in the fight |

**Quests** (`ui/questPanel.js`, the Switch game's quest log; Q in the fight or from Settings, X or Esc to go back) shows `data/quests.js`: seven quests of five steps, for Alexis only. The steps of a quest are done in order, and only the current one counts; all seven quests run side by side. A step is a small rule that looks at the sim's events (`ui/questLog.js`), so quests never change the fight and give nothing but the tick. A notice at the top says when a step is done. Progress is kept in `localStorage` under `mspa:black-king:quests`: it outlives a lost fight, a reload and Reset game.

Volumes and keys are kept in `localStorage` under `mspa:black-king:settings`. The game is silent while paused, so a moving slider lets its own sound through: the music for a moment (then back to where it was), or a hit.

## 3. Movement and gravity

- One jump, from the ground.
- **Zero gravity: double-tap Space and hold.** She keeps going the way she was going, at that speed. It does not lift her and she cannot steer or speed up. The same double tap while drifting stops her dead; letting go gives gravity back.
- **Attacks in zero gravity** do not lunge: with nothing to push off from, she only turns to her target. Two weapons move her all the same. **A rocket** throws her the other way at sprint speed, for no Rage; the next one adds to it. **The ball and chain** takes her along with every throw, forward and down, faster the longer it was charged: a dive, not a way to stay up. Slams still drop her, and hops still hop.
- **The whip in zero gravity** is the third way to get about: a hook pulls something small to her and pulls her to something big, and swinging round it flings her on (`sim/tow.js`). Weights are in `data/enemies.js`.
- **Holding Shift in the air** stops the fall: she sinks slowly and lands without damage.
- **Walls and ceiling:** drifting into one makes it her "down", and she walks and fights on it. Holding Space for 0.25 s pushes off, back to normal gravity.
- Walls and ceiling are flat, in the six axis directions; the floor has hills (`game-black-king-field.md`). The camera eases to her new up over 0.35 s.
- **Ninja run:** 1.9x run speed, and it needs Rage. Shots from the front are knocked aside for free.
- The demo arena is closed: its walls and ceiling are solid. Open edges come with the real map.
- Falling off the arena returns her to the last safe ground with fall damage.

## 4. Strife options

**Aggrieve.** Light and heavy attacks chain. Every weapon has its own tree and its own named combos (`data/combos.js`), some of them with a pause: the weapon twinkles when it is time for the late press. **Links** (`data/links.js`): one weapon opens an enemy (launched, dazed, flung, pulled in), another cashes it in.

**Alternate.** Swapping mid-combo carries the string on: after two hits with the whip, the axe goes on with its third (`sim/strings.js`). Past the end of a string it plays the weapon's swap attack. Swapping can cancel the recovery of any attack.

**Avenge.** As in Metal Gear Rising, there is no block button: move toward an attacker and click light once it glints red. Just before the blow that is a parry: a pawn goes straight into an Abuse, a shot goes back to its shooter, a rook kneels and is open to 2x damage for a moment, and a click then is that weapon's own counter (`CO`). Any earlier click only blocks: no damage and no counter, and it wears the guard meter; an empty meter breaks the guard. Before the glint, or with the stick elsewhere, the click is an attack. Every weapon has its own block, its own window and cost, and its own way to turn a shot aside. Details: `game-black-king-feel.md` section 6.

**Antagonize.** She plays a taunt, also on the run, in the air and in zero gravity; when it is over, the locked or nearest enemy loses its temper: 1.3x speed, 1.5x damage, no fear, attacks more often. It is the way to fill the Rage bar: a calm enemy gives very little (section 6).

**Abuse.** Works on a **broken** enemy (20% health or less, shown by a purple outline). A normal hit still kills a broken enemy but gives no Rage. One move never kills an enemy that was not broken before it: only the fully charged ball and chain can, and the fraymotifs. When an enemy breaks it reels, confused, for 5 s, then fights on. It keeps the purple outline and can be Abused at any time, even in the middle of an attack. Each Abuse is a custom paired animation picked at random from a pool for the held weapon: 10 per weapon and 5 for her bare hands, 75 in total, none again within five. Nobody attacks during it: the others look on. They play with the enemy first and finish it with far too much force: slapstick, with only the weapon and what is on the stage, no magic. **Mashing light and heavy** repeats the middle up to 4 times and drives up an OVERKILL number (for show) that ends in a title card. Pools are plain lists, so adding one means adding a clip and a line of data.

**Anthem.** Charges from damage dealt (1,500 fills it). When full, she can play any fraymotif.

## 5. Weapons

**Only the polearm damages more than one enemy per attack.** Damage and timing are in `data/weapons/<id>.js`.

| Weapon | Purpose | How it attacks |
|---|---|---|
| Whip | Controls one enemy at long range, and breaks it early | Clicks. Lashes pressed on the beat hit harder; hooks pull it in, drag it about, take its weapon or boot it away |
| Polearm | Crowds | Clicks. Wide sweeps through everyone in reach |
| Dual knife | Close and fast | Clicks, the fastest. Sticks to one target |
| Axe | Breaks anyone down | Clicks, as quick as the polearm. The biggest clicked hits. Splits a shield and hits whoever is behind it in one blow; its combos wound the legs, the arms or the armour for 10 s. Bad at closing in, so it can be thrown, and stays where it stuck until she pulls it out |
| Ball and chain | One huge blow | Only by holding: swing it round, let go. A tap does nothing. In zero gravity it takes her along, forward and down |
| Bow | Precise | Hold to draw, let go to shoot. Weak spots take 3x. Heavy is only a quick bash |
| RPG | Large targets | Hold to aim, let go to fire. Rockets wander off course. The blast hurts one and knocks the others down. In zero gravity it is her engine. Heavy is only a quick bash |
| Bare hands | The stand-in | Only while the axe is thrown, a weapon has no shots left, or a card is in her hands. Quick, short and weak, and hard to parry with |

Every blow's damage is the move's number x 0.5 (`TUNING.weapon.base`) x the weapon's `power` x Rage. `power` in each weapon file: whip 1, polearm 1, dual knife 1, axe 1, ball and chain 0.85, bow 0.8, RPG 1.2, bare hands 0.5. Full Rage is x4; at no Rage the blow is the table's number times 0.5 and the power.

## 6. Rage (0 to 100)

- An antagonized enemy gives Rage at the full rate: 8 for an Abuse, 1.5 for each round mashed (up to 4), 4 for a Link.
- A calm one gives very little (`TUNING.rage.calm`, a quarter): 1 for an Abuse, 0.375 for a mashed round, 1 for a Link.
- **MASH** stands big and gold at the top of the picture in every Abuse, as long as a press counts (`mashOpen` in `sim/abuse.js`). With no press by the end of the first round (1.6 to 2.3 s, by the clip) the Abuse skips to its last blow (`TUNING.abuse.skip`): same kill, health and base Rage, only no bonus. So with a full bar she just lets it run.
- As it fills, she scales up to 4x damage, 1.5x attack speed and 2x swap speed. The RPG gets no damage and no attack speed from Rage.
- A badge right of the Rage bar shows the damage factor as it fills. At full Rage it jumps out, big and gold, with the attack speed under it (`rageBoost` in `ui/hud.js`). It hides while she holds the RPG.
- **She is a storm, and her Rage shows it** (`render/stormFx.js`, `STORM`), by the damage factor beside the bar. From x1.1 to x2 a few small purple clouds flow out of her and build up round her (seven at most); from x2.1 to x3 it rains out of those clouds as well, straight down, as real rain does: single drops that speed up, stretch into streaks and splash on the floor, in a curtain of finer ones (`render/rainFx.js`); from x3.1 to x4 lightning strikes her out of her clouds, more and more of it, and the cloud it leaves from lights up from inside. At no Rage there is nothing. There is less of it where it would hide something: in blade mode and in the films.
- After 10 s without hitting an enemy it drains 2 per second (`TUNING.rage.idleDrain`). A swing at the air, or a hit on her, does not stop the count. While it drains, `player.rageFading` is true and the HUD shows the fade.
- **What takes Rage out of the bar:** every dodge 3 (`TUNING.dodge.cost`; free in debug mode), an **Annihilate** in Raucous Ritardando 4 a press and 7 a second while the blade is out (`RITARDANDO`). With less than 10 Rage in the bar (`rage` in `data/fraymotifs.js`) neither Tempest Tonic nor Raucous Ritardando starts, and the Anthem is kept. No weapon spends Rage.
- **Extend (25 Rage):** adds 5 s to a fraymotif countdown, or 3 s to its ending ability.
- **Heal:** only when no wave or encounter is active. Hold to convert Rage to health: 100 Rage restores 50% of max health, over 2 s for a full bar. Release to stop.
- **Invincibility (switched off for now):** drains 7 Rage a second while on, as Annihilate's blade does. She can still attack. `KIT.invincible` in `data/kit.js` is the one switch: with `false` its key, its row on the Controls page, its line on the stats page and its quest step are gone and the fight ignores the button; with `true` they are all back. The quest step has a stand-in in the same place (Deep breaths), because saved progress is a step number.

## 7. Fraymotifs

Shared flow: music starts, the countdown runs, and a condition is tracked on screen. **The finale** is the last 5 s (`FINALE`). Only there, and only with the condition met, can the ending be had, and only by one last deed (the table). Too early does nothing, and too late is a failure. The HUD says FINALE IN n s once the condition is met, and then names the deed with its key, big; it pulses at the moment that counts. The countdown is the track's length unless `data/fraymotifs.js` sets a number. Dummy tracks are 30 s.

| Fraymotif | During the countdown | Condition | Last deed | Ending |
|---|---|---|---|---|
| Fury Fugue | Enemies in the radius are antagonized. Rage fills passively, faster with more enemies in the radius | 5 Abuses | Abuse one more: a broken enemy, or one she parries | A film of its own for each weapon (below), on everyone in the radius. Kills all but rooks and bishops that were not broken |
| Tempest Tonic | It rains. Her dodge is what counts: a big cue names the key. An enemy that misses her opens a counter. Counter damage is shown | Dodge 10 attacks | Dodge one more | Time slows for 10 s for everyone but her |
| Vengeful Vibrato | She takes no damage. Blocking a hit instantly Abuses. Blocked damage is counted | Block 50 damage | Counter one more blow (or shot) just as it lands | A film (below): whoever she countered flies right across the map and takes 300 damage, 60 to everyone within 18 m |
| Raucous Ritardando | Abuse becomes Annihilate: the blade mode of Metal Gear Rising (below). Damage is counted | Deal 600 damage | Cut one more down | A film: that same line leaves her as a blast of air and cuts everyone it reaches |
| Discordant Crescendo | Instant weapon swaps, and flight | Deal at least 60 damage with each of the 7 weapons | Swap once more, and hit someone | Rage Mode for 15 s (below) |

**The dodge** (`sim/avenge.js`) belongs to Tempest Tonic. While that motif runs, its finale and ending too, a press of Shift or B dodges at any time: out of a swing or a stagger, on the floor and in the air, whether anything is about to hit her or not. Outside it the key only slows a fall, held in the air; on the ground it does nothing. A dodge still going when the motif ends goes on to its end, and what it dodged stays harmless. **What counts as dodged:** it carries her 5.6 m, so she is long gone when the blow lands. Every attack that is under way when she sets off counts, from the start of its wind-up (no red glint needed), and so does one that begins before the dodge and its wait are over. It does not matter which way she faces. Such an attack cannot hurt her any more: its later cuts pass through her until it is over (at most `TUNING.dodge.holds` s), and its shots fly past her, a hex orb included. It counts once. One that was broken off does not count. With no direction held she hops away from the nearest attacker, and with nobody attacking straight back. While she dodges attacks her Rage does not fade. With less Rage than a dodge costs there is none, and the HUD says NO RAGE TO DODGE. In debug mode every dodge is free. Every dodge is a low dash the way she goes and leaves blue afterimages.

**The final slash** (`inSlash`) is the last line she drew, not a circle round her: it takes who that line crosses, in front of her and on the screen, at any distance. Nobody beside or behind her. Far away the line may miss by 4 degrees, as it is that wide on the screen. In the finale the line in blade mode is drawn without end, and everybody it would take glows. It is not everywhere at once: the line leaves her blade as a blast of air (`blastReach`), faster and faster, and each one is cut when it gets there.

**The last counter** of Vengeful Vibrato (`sim/motifs/vibratoCounter.js`, `COUNTER`): she stops the blow dead. Everybody near is lifted off the floor and shakes, and all the rubble that hung in the air runs into her weapon. Then one whole turn, and it all goes back through the one in front of her, who flies right across the map (the way he came, turned just enough to leave at least 48 m), through any statue in his way, and smashes into the glass wall. Only a click inside the weapon's guard window does it. Too early, the blow is only stopped.

**Rage Mode** (`UNLOCK`, `render/rageFx.js`) begins with a film: she folds up round it as light and her seven shards run into her, it lifts her, bursts, throws back everyone near, and she comes down in her other body. The 15 s run from the end of that film, and Extend does not stretch them. In it her Rage is full and nothing takes any, what Rage does is doubled (8x damage, 2x speed), she takes half damage, and anybody can be Abused at once, whatever their health.

**Fury Fugue's endings** (`data/fugue.js`, `sim/motifs/fugueEndings.js`), one for each weapon:

| Weapon | Ending |
|---|---|
| Whip | Grabs the nearest one, whacks the others onto a heap with it and brings it down on top. One low lash rips the whole heap up into the sky, and a storm of 13 lashes, ever faster, throws them about up there. Then a hush, the whip drawn all the way back, and one crack: a line of light through all of them, the world stops on it, and they go off like rockets while she turns her back |
| Polearm | Spins it over her head like a rotor, which lifts her and draws everyone in, then throws them all out. The shaft turns from the first moment until she stands |
| Dual knife | Jumps from one to the next, a cut each; they fall when she has turned her back |
| Ball and chain | Two turns with the chain ever longer, until it has hit everybody; the last one is knocked to where the ball then comes down |
| Axe | Throws it, and it flies through each of them and back into her hand behind her back |
| Bow, RPG, bare hands | Borrow the whip's for now |

**The show** (`render/epic.js`, `render/motifFx.js`): every fraymotif has its own colours (`MOTIF_LOOK` in `data/visuals.js`). It opens with a beam of light, a wave over the board and its name slamming in, and in the finale the edges of the picture burn. The endings share a set of big pictures (the dark, speed lines, lightning, lines of light, a floor that splinters). `prefers-reduced-motion` leaves out flashes, speed lines and shaking.

**Each fraymotif changes the whole world** (`render/worldFx.js`, `WORLD_LOOK` in `data/visuals.js`), and nothing is drawn round her but that:

| Fraymotif | The world |
|---|---|
| Tempest Tonic | A rainstorm (`render/tempestFx.js`) |
| Fury Fugue | The scenery turns a dark red, the characters only a little. Only a thin line on the floor shows how far she enrages them |
| Vengeful Vibrato | The heavy amber light before a storm. Pieces of the board hang in the air and tremble, jump at every block, and hang higher the more she has taken (`render/vibratoFx.js`) |
| Raucous Ritardando | All colours go dull and a little grey, more so while the blade is out |
| Discordant Crescendo | The scenery turns purple, the characters keep their own colours, and purple lightning falls on the board (`render/crescendoFx.js`) |

**Films** (`render/cinema.js`): in these endings, the final slash, the last counter and the start of Rage Mode she is out of the player's hands (`player.staged`), the camera leaves her shoulder for shots of its own, bars close in and the HUD goes. `prefers-reduced-motion` keeps the normal camera. A shot with something in its way (a statue, a hill, somebody at the lens) is taken from further round, and a statue that is still in the way is left out of the picture for that shot (`cinema.hidden`). In the final slash the last one she cut stands there while she winds up; then a purple line of air leaves her blade, runs out over the board, and they come apart one after the other as it passes.

**Annihilate** works as in Metal Gear Rising. A tap of the Abuse button is one level cut. Held, it is blade mode: the world nearly stands still, the mouse (right stick) turns the line, a swing across it (letting the stick go) cuts, light cuts along the line, heavy straight down, and the move keys turn the view. Any cut kills a pawn of any kind; a rook or a bishop falls apart only when it is broken (20% health), and is worn down before that. A press costs 4 Rage, and every second with the blade out 7; with less than a press costs, the button is an ordinary Abuse if somebody is broken, and otherwise says NO RAGE. The HUD shows ANNIHILATE and its key as long as it can be used.

**Annihilate cutting:** the enemy's current pose is frozen into a plain mesh and cut along the aimed plane, with the cut face filled. Models must be closed (watertight) for the fill to work. What has been cut can be cut again: the pieces hang in the slowed world, and every further line through them makes more of them (`render/slicer.js` `cutPart`; parts that no longer touch fly apart on their own; at most 120 pieces).

## 8. Pawn

One sword, 100 health. Six attacks (`slash, thrust, combo, spin, leap, feint`), each with its own wind-up to read. At most 2 attack at once; the rest take places around her, and one tries to get behind.

States: `idle, advance, circle, windup, strike, recover, flinch, launched, dazed, enraged, confused, scared, flee, regroup, rally, act, towed, disarmed, abused, dead`. A broken enemy has no state of its own: `enemy.broken` is true for good, and `confusedUntil` runs its 5 s reel.

**Fear:** pawns hold their nerve until a leader dies near them: a rook, a bishop or a **lead pawn** (crown, more health, gives orders). Then some of the squad panic, flee, regroup and come back together. Antagonized pawns are never scared. The rules are in `sim/squad.js`.

**Quirks** (`data/quirks.js`): every pawn is one of six characters (show-off, lazy, hothead, dancer, polite, clumsy) with a costume, an idle act, small habits, and its own way to watch an Abuse. Rooks and bishops have a few acts too.

**Without a weapon** (the whip takes it, `sim/enemies/disarmed.js`): it stares at its hands, runs after the weapon and picks it up.

- Pawns cannot reach her on walls or ceilings: they scatter, take cover and regroup.

Demo waves start with sword pawns and, from wave 2, a lead pawn, then mix in the enemies below: shield pawns (wave 4), ranged pawns (5), a rook (6), a bishop (7) and all of them (8); waves 9 to 12 are bigger mixes. The list is `data/waves.js`. No more than 12 are active at once. In the comic page the fight waits for a click (`#start-btn`).

### Other enemies (after the pawn feels right; stick figures too)

| Enemy | Health | Behavior | Countering it | Enraged (antagonized) |
|---|---|---|---|---|
| Ranged pawn | 70 | Blaster, 8 damage. Keeps 10-16 m away, repositions, can be scared like a pawn. Can shoot her on walls and ceilings | A parry sends the shot back | Closes in and fires faster |
| Shield pawn | 100 | Sword pawn that blocks from the front. What opens the shield depends on the weapon: `game-black-king-feel.md` section 7 | A parry gets around the shield: instant Abuse | Charges behind the shield |
| Rook | 400 | Large and slow. Slams, sweeps, stomps, a backhand and a charge. No panic, no flinch from lights | A parry staggers it and opens a 2x counter | Loses its slowness: runs and chains slams |
| Bishop | 120 | A little smaller than the rook. Walks in the backfield, blinks away, and now and then flies circles over her head. Buffs allies (damage), weakens her (slow, less damage), fires spell bolts | A parry sends the bolt back | Stops buffing and spams shots |

Only the sword pawn and shield pawn give an instant Abuse from a parry. All of them can be Abused when broken.

## 9. Look and performance

- Skaia: a black and white marble board with hills and breakable statues, a chequered battlefield round it, giant chess pieces and both castles, a blue sky full of painted clouds that show visions, golden light.
- Cel shading with ink outlines, colored slash trails, hit-stop, small camera shake.
- Target: 60 fps on integrated graphics at 720p. Under 100 draw calls and 150k triangles.
- One small shadow map or blob shadows, no post-processing passes, pooled effects, no per-frame allocations. Resolution scales between 50% and 100% to hold the frame rate (`render/pace.js`, `BUDGET`): a step down when more than a tenth of the last 45 frames came late and the processor is not to blame, a step up when at most one did. One long frame changes nothing, since each change costs about 20 ms itself. On a screen faster than 60 Hz it aims for that speed (up to about 120), but not below 75%. Paused, the picture is drawn 30 times a second; off the comic page's screen, not at all. The audio device opens 300 ms after the first picture (or at the first key or click): `audio.open()`.
- Rules that keep it fast (`tests/frame-rate.test.mjs` checks them):
  - A see-through material with two sides needs `forceSinglePass: true`. Without it three.js draws it twice and looks its shader up again every frame.
  - An effect with nothing to show has `visible = false`; a count of 0 or slots scaled to nothing still cost a draw call.
  - Every material a fight can show is on the scene before the first picture, on a hidden stand-in if need be: `render/warmUp.js` draws them all once into one pixel, so none is prepared in the middle of a fight. Shader errors are read only with `?debug=1`.
  - Per bone and per chain link: no new arrays and no `Math.hypot`.
  - In a big window the graphics chip is the limit, and what fills the screen is what costs: the arena floor was 40% of the picture. Its noise is baked into a texture (`GLSL_NOISE_BAKED`, `render/skaia/layout.js`); use that, not `GLSL_NOISE`, for any large surface.
- Fullscreen is in Settings. The iframe needs `allow="fullscreen; gamepad"`.

## 10. Models and animations

- Animations are keyframe data in `anims/`, written against a fixed skeleton in T-pose: `hips, spine, chest, neck, head, shoulder.L/R, upperArm.L/R, foreArm.L/R, hand.L/R, thigh.L/R, shin.L/R, foot.L/R`, plus the attachment points `weapon.R` and `weapon.L`.
- Rotations are stored relative to the T-pose in character space and converted at load, so the bones' own axes in Blender do not matter.
- `tools/preview.html` exports the stick-figure rig as `.glb`. The user imports it in Blender, skins a model to it, and saves as `models/alexis.glb` or `models/pawn.glb`. If the file exists it is used; if not, the stick figure is.
- Model rules: T-pose, facing +Z on export, 1 unit = 1 metre, the bone names above, watertight meshes, under 8k triangles for Alexis and 2k for a pawn.
- Weapons are separate files: `models/weapons/<id>.glb`, with the origin at the grip.

## 11. Code structure

The simulation never imports rendering, audio or the page, so it runs in Node. It advances in fixed 1/60 s steps with a seeded random generator. It reports what happened as events; rendering, sound and UI only listen.

```
black-king/
  index.html  main.js   start-up and frame loop
  data/       tuning, controls (every key), weapons/<id>, combos, links, abuses, taunts, quests, fraymotifs, fugue, field, cards, enemies, enemyAI, enemyLook, waves, visuals
  sim/        common (the helpers all use), world, player, gravity, ninja, combat, ranged, links, avenge, abuse, rage, motifs/<id>, squad, projectiles, ground, field, sylladex, enemies/<type>
  anims/      choreo and fk (the tools), weapons/<id>, weapons/carry, abuses/<id>, foes, foesBody, locomotion, flight
  render/     scene, camera, hudPoints, rig, props, animator, poser, actors, trails, ribbon, effects, fireball, guardFx, <motif>Fx, cinema (the films), hills, fieldFx, cardFx, slicer, skaia/
  input/      bindings (the keys as they are now), keyboard and mouse, gamepad
  ui/         hud, strifeDeck (the seven cards), sylladexHud, menu (Esc: the views and the way back), window and pages/<id>, pageData (their texts), questPanel (the quest log page), questLog, switchPages (the Switch game's own pages), settings, crosshair, debug panel
  shared/     ../shared: the menus both games use (settings and controls panels, bindings factory, nav, dom, fullscreen, menu.css); see docs/game-shared-menu.md
  audio/      audio.js, music/<fraymotif>.mp3, sfx/
  models/     user models
  tools/      sheet, strip, checkClips, preview, skaia (see the animation doc)
  vendor/     three
  tests/      Node tests
```

Interfaces between the modules: `game-black-king-contracts.md`. Files stay under about 1,000 lines.

## 12. Testing anything instantly

- **Scenarios:** `index.html?scene=<name>` starts directly in any situation (an unknown name plays the normal game): `sandbox`, `weapon-<id>`, `abuse-<id>-<n>`, `motif-<id>`, `enemy-<move>`, `spawn-<type>`, `pawn-panic`, `sylladex`, `wave-<n>`. The full list is `sim/scenarios.js`.
- **Film strip:** `tools/strip.js` films the running game, with scripted keys, into one picture.
- **Debug panel (`?debug=1`, on the game's own address or on the comic page, `/read/1/15?debug=1`):** spawn pawns, fill Rage or Anthem, god mode, freeze AI, free dodge (on from the start: dodges in Tempest Tonic take no Rage), slow motion, step one frame, show hitboxes and AI states, live tuning sliders with copy to clipboard.
- **Console:** `window.BlackKing` (end of `main.js`) gives browser tests the world, `restart(scene)`, `step(n)`, `pause()`, `resume()`, `spawn(type)`, `setSpeed(x)`, `stats()` and the quest log.
- **Node tests:** `npm run test:king -- <suite>` runs the simulation without a browser. Suites follow the `sim/` modules.
- **Same seed, same fight:** the simulation is deterministic, so a seed and a script of inputs reproduce a bug exactly.
