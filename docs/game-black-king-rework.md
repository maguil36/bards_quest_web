# Fight the Black King: combat rework

The user's notes after the first playthrough, turned into rules. This is the detailed combat spec; `game-black-king.md` is the overview.
The numbers are in `data/weapons/*.js` (fields in `data/weapons/build.js`), `data/links.js`, `data/combos.js` and `data/enemyAI.js`. The user tunes them.

## 1. Rules
- **Only the polearm damages more than one enemy per attack.** Every other move damages at most `targets` (1). A rocket's blast damages the nearest enemy and only knocks down the others. A thrown enemy knocks down whoever it hits, without damage. Fraymotifs keep their own rules.
- **Attack speeds differ:** knife fastest, then whip, polearm, axe. Ball and chain, bow and RPG charge. `weapon.cancel` = seconds after the active phase before the next move in the chain may start.
- **Charge** (`move.charge`): holding the button charges, releasing plays the move. Released before `min`: nothing happens and she is free. Damage factor goes from 1 at `min` to `mult` at `full`. Holding past `full` keeps full. Ball and chain has no attack that is not a charge.
- **Beat:** a press later than `weapon.beat` seconds after the active phase is a late press and uses `next.lightLate` / `heavyLate` if the move has it, else the normal `next`. The chain stays open for 0.35 s after the recovery. When a move with a late branch reaches its beat, emit `beat { weapon }` (a glint and a tick).
- **Links:** a landed move with `opens` sets `enemy.opening = { kind, weapon, until: time + LINK.time }` (a daze lasts at least `daze`). A hit from another weapon with `LINKS[weapon][kind]` deals x`LINK.damage`, adds `LINK.rage`, clears the opening and emits `link { name, enemyId, from, to }`.
- **Daze:** state `dazed` for `daze` seconds: stands and sways, does not act. Four combos of the axe have it, and one of every other weapon. Rooks and bishops take half the time.
- **Carried strings:** a swap keeps the depth of the string (`sim/strings.js`), so weapons can be mixed inside one combo.
- **Moves that carry** (`move.carry`, `sim/carry.js`): the first one hit goes along on the weapon and is thrown at the end: axe Grindstone, polearm Flag Day, whip Carousel, and the hand's Judo (over her shoulder, thrown behind her). Its place is a path `[u, az, r, h]` measured from the clip's weapon tip, so a changed clip needs a changed path. A rook or a bishop is too heavy and just takes the hits. Whoever a carried one is swung into falls over, without damage.
- **`fuse`:** the enemy is left holding a lit rocket (RPG Hold This). It goes off after `time`, or when the enemy dies.
- **`paced`:** the clip's contact part lasts the whole active phase. For moves with several blows or turns. Until those are done, a blow from a small enemy costs her health but does not stop the move; a rook's or a bishop's does (`playerHurt { amount, stands }`). **`squash`:** how flat a blow from above presses the enemy (render only).
- `combo` on a move: emit `combo { id }` the first time that use of the move lands (for a shot, when it is fired).

## 2. Controls
| Action | Keyboard and mouse | Controller |
|---|---|---|
| Jump | Space, once, from the ground | A |
| Zero gravity | double-tap Space and hold: she drifts on the way she was going, no lift, no steering. Double-tap again: she stops. Let go: gravity | double-tap and hold A |
| Wall and ceiling | drift into one and she lands on it. On it, hold Space 0.25 s to push off, back to normal gravity | same |
| Avenge: the guard (see `game-black-king-feel.md` section 6) | stick toward the attacker, then light as it glints red | stick toward the attacker, then X as it glints red |
| Counter | light or heavy within 1.2 s of a parry | X or Y |
| Cancel a fall | hold Shift in the air: she sinks slowly and lands safely | hold RB |
| Ninja run (needs Rage) | double-tap a direction and keep holding it | hold RT |
| Antagonize; the stats window; Anthem | R; E; hold Z | D-pad up; Back; D-pad left |
| Settings | Esc | Start |

Since then, C opens the controls page and Q the quest log (both from Settings too), so Anthem moved to Z. LB does nothing. Flight in Discordant Crescendo is unchanged, except that Shift goes down. The current table is in `game-black-king.md`.

**Ninja run:** 1.9x run speed, fast turns, jumps carry the speed. Shots from the front are deflected for free, 0 damage, at any time (event `deflect { mode: 'run' }`). Melee is not blocked. It needs Rage and ends when the Rage runs out. An attack ends it, and so does Avenge in the air. Not while charging.
**Avenge:** the guard, as in Metal Gear Rising (`game-black-king-feel.md` section 6). Push the stick toward an attacker and click light once it glints red: she turns to it and stands ready until the blow is due. Clicked inside the weapon's `guard.window` of the blow it parries; earlier it only blocks. Shift dodges only in Tempest Tonic, for Rage (`TUNING.dodge`). Melee blocked: no damage, `blocked { weapon, pos, enemyId }`. **Shots blocked: no damage at all**, `deflect { mode: 'guard', weapon, pos }`; in the parry window the shot goes back to its shooter (`parry { projectile: true, weapon }`).

## 3. Enemies
Keep the flee and regroup behaviour and the bishop's blink: the user likes them. **Only a leader's death (rook, bishop, lead pawn) scares a squad.** Quirks: `data/quirks.js`.
- **Melee variety.** Each attack is an entry in `data/enemyAI.js` `PAWN_MOVES`: `{ windup, strike, recover, damage, range, arc, lunge, track, hits, weight }`. `track` = rad/s it still turns while winding up.
  - `slash` overhead, 0.5 s. `thrust` 0.6 s, lunges 2.6 m, narrow. `combo` two cuts, 0.45 s then 0.25 s. `spin` 0.7 s, all round, used when she is behind or beside it. `leap` 0.75 s, from 4 to 7 m, comes down on her. `feint` starts a slash, holds 0.35 s longer, then cuts.
  - Shield pawn: `bash` (0.4 s, knocks back) and `slash`. Rook: add `stomp` (0.7 s, shock ring) and `backhand` for behind it.
  - `windup` and `enemySwing` events carry `attack: <name>`.
- **Smarter:** slots around her so they come from different sides; a flanker tries to get behind; when two hold tokens their strikes are 0.25 to 0.6 s apart, never on the same frame; after her finisher whiffs, the nearest one rushes in; pawns more than 9 m away run. They back off for a moment when she charges the ball or RPG at them (70%).
- **Harder to dodge by walking:** `track` on every attack and a small lunge on every strike. Still always parryable.
- **Blaster** shots a little faster: 18 to 22 m/s, `lead` 0.35 to 0.65.
- **Bishop:** height 2.5 (rook 2.8), radius 0.6. Stands and walks on the ground. Every 5 to 8 s it takes off and circles or strafes over her head for 3 to 4 s, casting, then lands. Keeps the blink.
- **Enraging:** an antagonized enemy enters state `enraged` for 0.9 s (roars, invulnerable to flinch), event `antagonized { enemyId }` as now. Her taunt comes first (`game-black-king-feel.md` section 8).

## 4. Interface
- Weapon bar replaced by her **strife deck**, looking like the Switch game's: the same card art and portfolio frame (`public/images/rage/`), seven cards, keys 1-7, the held one raised; an eighth, her bare hands, while a weapon is missing.
- **Esc** opens the settings panel, **I** the stats window straight from the fight: paused, styled as the Switch character window, with its six pages (`game-black-king.md` section 2).
- **Strife Portfolio** (the combo page): the portfolio and the picked weapon's facts on the left; on the right every combo from `data/combos.js` with button icons for the active device, its damage and, under the damage, a tag for each condition it inflicts (stun, confusion, speed, attack or defense down, wounds, disarmed, leashed: `comboConditions` in `ui/deckData.js`), then its Links from `data/links.js`.
- Landing a combo or a Link shows its name at the side for a second. The window is an overlay inside the game; the page never moves.

## 5. Skaia
Bright blue sky full of clouds, the checkered battlefield, chess everywhere. Clouds show faint moving visions. `models/skaia.glb`, if present, replaces the scenery made in code; the floor and walls stay the game's.

## 6. Clip names
See [`game-black-king-animation.md`](game-black-king-animation.md).
