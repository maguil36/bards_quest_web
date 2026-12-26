# Fraymotifs: registry, ctx and round hooks

For the builders writing `<character>.js` in this folder. Read this and the spec only.

## Files

- `registry.js`: `registerFraymotifs(map)`, `getFraymotifRunner(id)`, `getFraymotifEntries(characterId)`. battleFraymotifData.js
  registers every module when it loads. Nothing else needs to change for a new fraymotif.
- `<character>.js`: one module per character. It exports `FRAYMOTIFS`, an array of entries. Victor has no module.
- `../battleFraymotifCtx.js`: builds the ctx (`createFraymotifCtx`) and implements every helper below.
- `../battleCombatRoundHooks.js`: the round bookkeeping and hook registration (`beginRound`, `fireRoundEnd`, `trackAction`).
- `../battleControllerFraymotifTargets.js`: the target steps for each targeting kind.
- `../battleFraymotifData.js`: partner helpers (`pooledCharge`, `spendPooledCharge`, `missingPartners`, `fraymotifCast`, ...).

## The entry

```js
export const FRAYMOTIFS = [
  {
    id: 'fury_fugue',                  // unique across all characters, snake_case
    name: 'Fury Fugue',
    cost: 1000,                        // every fraymotif is 1000
    partners: [],                      // [] solo; ['alexis'] joint (must be in the strife and alive); 'party' = every living ally
    category: 'physical',              // 'physical' | 'special' | 'status' | 'heal' (a label, the engine does not branch on it)
    priority: 0,                       // turn order: higher acts first (Tempest Tonic +3, Blinding Bolero +2, ...)
    targeting: 'enemy',                // see Targeting kinds below
    base: 'Every enemy is confused and gets ATK +1 for 4 turns, then takes a 0.5x hit.',
    condition: 'The hits deal 500+ in total.',   // 'none' when there is no condition
    bonus: 'Every enemy gets DEF -1 for 4 turns.', // 'none' when there is no bonus
    usable(ctx) { return true; },      // optional: true, or a string with the reason it cannot be cast now (see below)
    run(ctx) { /* plays the cast */ },
  },
];
```

Text: one short sentence per field, present tense, starting with a verb, naming the character (not "the caster").
The tooltip shows `Who:` (Solo / With <partner> / Whole party), `Does:` (`base`), `If:` (`condition`) and
`Reward:` (`bonus`). `If` and `Reward` are left out when the condition is `''` or `'none'`. Write `condition` and `bonus`
as `''` when there is none.

Highlights: wrap amounts and durations in `{kind:text}` tokens. Kinds: `dmg` (damage and power), `up` (stat raises),
`down` (stat drops), `heal` (healing), `turn` (durations), `status` (statuses). The tooltip colours them;
`fraymotifPlainText(str)` (registry.js) strips the tokens for plain-text places. Example:
`Hits every enemy for {dmg:0.5x power}, makes them {status:confused}, and gives Alexis {up:ATK +2} for {turn:4 turns}.`

## ctx

`run(ctx)` gets one ctx per cast. `ctx.caster` is the acting character, always.

| Field | Meaning |
|---|---|
| `caster` | the battler casting it |
| `target` | the chosen target (an enemy, or an ally for `ally`/`any` kinds); for `none` it is the combat's default enemy |
| `targets` | the ordered list of picked targets (`ordered3`, `bolts4`); `[target]` otherwise |
| `picks` | the raw picks: `{ target, targets, potionId }`. `potionId` is set for `potionThenEnemy` |
| `allies` | living party (battlers), caster included |
| `enemies` | living enemies |
| `combat` | the combat system (escape hatch; prefer the helpers) |
| `isSquad` | true in a party battle |
| `fraymotif` | this entry |

### Helpers

**`ctx.hit(target, opts)`** returns the damage dealt (0 on a miss). Handles KO, HP, the damage log, the crit log and the
`missedThisBattle` flag. Options (use one power source):
- `mult: N`: N x the caster's equipped weapon power, through `calculateDamage`. Crits, stages, the target's DEF and Light
  Destroyer all apply. Accuracy uses Light Destroyer's halving (Nicholas's rifle).
- `fixedPower: P`: power P through the same formula. No Light Destroyer accuracy halving.
- `flat: N`: exactly N damage, no formula, no crit, no stages.
- `type`: `'physical'` or `'special'` (the stat pair used). `'weapon'` or omitted uses the weapon's own type.
- `alwaysHit: true`: skip the accuracy roll. Otherwise every hit (flat included) rolls the caster's accuracy.
- `alwaysCrit: true`: always a critical hit (not for `flat`).
- `ignoreRaised: true`: the target's positive DEF / SP.DEF stages do not count.
- `ignoreEvasion: true`: the target's evasion does not count (Case Closed).
- `lowerDefense: true`: uses whichever of the target's DEF and SP.DEF is lower, with the matching attack stat.
- `damageMult: N`: multiplies the final damage (Lucid Lament's x2).

**`ctx.stat(battler, { atk: -1, def: 1, spAtk: 2, spDef: 0, speed: 1, acc: -1, eva: 0 }, turns = 4)`** changes stages
through the engine's `changeStats`: capped at +-6, Tactician's +1 on Austine's raises, Bloodborne's protection, timers.
Keys (lowercase letters only): `atk`/`attack`, `def`/`defense`, `spatk`/`specialAttack`, `spdef`/`specialDefense`,
`speed`/`spd`, `acc`/`accuracy`, `eva`/`evasion`. An unknown key throws, so a typo fails loudly.
"Every stat" means atk, def, spatk, spdef, speed and acc.

**`ctx.heal(battler, amount)`** heals up to max HP and returns the HP restored.

**`ctx.selfDamage(battler, amount, { canKO })`** takes HP off the battler. Without `canKO` it stops at 1 HP. Returns the HP lost.

**`ctx.flinch(battler)`** makes the battler lose its action this round, if it has not acted yet. Returns true when it did.

**`ctx.confuse(battler, turns = 3)`** applies the ANTAGONIZE confusion.

**`ctx.expectedDamage(attacker, defender, opts)`** the deterministic estimate: no crit, the mean random factor (0.925).
Options: `mult`, `weaponId`, `fixedPower`, `type`, `ignoreRaised`, `lowerDefense`, or `move` (an enemy move object).
Use it for the "optimal target" checks.

**`ctx.planEnemyMoves()`** makes every regular enemy pick its move and its target now, and locks them for the round.
Bosses keep their own rules and are skipped.

**`ctx.plannedDamage(enemy)`** the expected damage of the enemy's planned move (0 for a status move or none planned).

**`ctx.log(msg)`** writes a battle log line. Every effect should write one. When a condition is met, log it, e.g.
`Condition met: 500+ damage!`.

**`ctx.enemySlot(battler)`** the battler's squad position, left to right (0 is nearest the allies). -1 when not an enemy.

**`ctx.lastAction(battler)`** the strife option or action type the battler used last round, or null.

**`ctx.previousRoundSnapshot(battler)`** `{ hp, stages }` of the battler at the start of the previous round, or null.
Scarlet Serenade uses it.

**`ctx.confuse`, `ctx.flinch`, ...** are above. Battler fields you may read: `hp`, `maxHp`, `stages`, `statusEffects`,
`damageTakenThisRound` (damage taken since the round began), `missedThisBattle` (true after any of its attacks missed this
battle), `actedThisRound` (true once it has acted this round), `fraymotifCharge`, `weapon`.

### Charge and cost

The cost is paid before `run` (the executor does it). Fraymotif damage never gives charge, unless a spec says so.
Joint fraymotifs pool charge (see Partners).

## Round hooks

Register from inside `run(ctx)`. A hook lasts this round by default. `{ turns: N }` keeps it for N round ends.

- `ctx.onRoundEnd(fn, opts)`: `fn()` after every battler has acted, before end-of-turn effects.
- `ctx.onAllyHit(fn, opts)`: `fn(ally, enemy, damage, missed)` when an enemy's attack resolves on an ally. `missed` is true for a miss, damage 0.
- `ctx.onAllyAttack(fn, opts)`: `fn(ally, enemy)` when an ally attacks an enemy with a non-fraymotif action (a move or a strife option that targets an enemy). Fires on a miss too.
- `ctx.onKO(fn, opts)`: `fn(battler, killer)` when any battler is knocked out (killer is null for self-damage).
- `ctx.onTurnStart(battler, fn, turns = 1)`: `fn(battler)` at the start of each round while the battler is alive, for `turns` rounds.

Hooks run through `combat.fireRoundEnd()`, `fireAllyHit()`, `fireAllyAttack()`, `fireKO()`, `beginRound()`. You do not call them.

Example: Tempest Tonic counters misses for the round.

```js
run(ctx) {
  ctx.stat(ctx.caster, { eva: 2 });
  ctx.onAllyHit((ally, enemy, damage, missed) => {
    if (missed && ally === ctx.caster) ctx.hit(enemy, { mult: 1.5, alwaysHit: true });
  });
}
```

## Targeting kinds

`targeting` says what the player picks before the cast (battleControllerFraymotifTargets.js). 1 vs 1 never asks where
there is only one choice.

| Kind | Picks | `ctx.target` / `ctx.targets` |
|---|---|---|
| `none` | nothing | the default enemy |
| `enemy` | one living enemy | the enemy |
| `ally` | one living ally, the caster included | the ally |
| `any` | one enemy or one ally | the picked one |
| `ordered3` | three enemies, 1st, 2nd, 3rd. With 3+ enemies a pick leaves the list; with fewer, repeats are allowed | `targets` in pick order |
| `bolts4` | four enemies, one per bolt: red, yellow, green, blue. Repeats allowed | `targets` in bolt order |
| `blast` | one enemy. The enemies 1 and 2 slots away light up while choosing | the picked enemy; use `ctx.enemySlot` for distance |
| `potionThenEnemy` | an ALCHEMIZE potion from the stock, then one enemy | the enemy; `ctx.picks.potionId` is the potion |

Picked targets that have fallen before the cast fall back to the default enemy (`ctx.target` then). Check `alive` yourself
if that matters.

## Partners and charge

- `partners: ['alexis']`: joint. The partner must be in the strife and alive. Its charge pays after the caster's.
- `partners: 'party'`: every living ally, except the caster. KO'd allies are ignored completely: they are not required, they
  pay nothing, and their charge is not counted. The menu's partner hexagons show every living member's aspect and are
  rebuilt each time the menu opens.

## `usable(ctx)`

Optional. Return `true`, or a string with the reason the fraymotif cannot be cast now. The menu greys it out, puts the
reason in the tooltip as the last line (`Unavailable: ...`), and a cast is refused with that reason.
Sombre Syncopation (not usable when its 33% cost would KO Tyson):
`usable(ctx) { return ctx.caster.hp > Math.floor(ctx.caster.maxHp * 0.33) || 'Its cost would KO Tyson.'; }`

## Rules the core already applies

- Light Destroyer: `mult` hits with Nicholas's rifle roll halved accuracy and the x2 damage of his weapon. `fixedPower`,
  `flat` and `alwaysHit` do not.
- Stages are capped at +-6. Tactician's bonus is in `changeStats`.
- A fraymotif that targets an enemy with `ctx.hit` counts as the caster acting: `actedThisRound` is set before `run`.
- The cast message and the damage summary are built from `ctx`. Return an object only for extra fields the animation reads.
  `run` may return `{ statChanges, statTarget, healAmount }`, which merge over the summary.

## Example module

```js
// alexis.js (example only)
export const FRAYMOTIFS = [
  {
    id: 'example_strike',
    name: 'Example Strike',
    cost: 1000,
    partners: [],
    category: 'physical',
    priority: 0,
    targeting: 'enemy',
    base: 'A 1.5x hit. The target gets ATK -1 for 4 turns.',
    condition: 'It KOs the target.',
    bonus: 'Alexis gets SPEED +1 for 4 turns.',
    usable(ctx) { return true; },
    run(ctx) {
      const dealt = ctx.hit(ctx.target, { mult: 1.5 });
      ctx.stat(ctx.target, { atk: -1 });
      if (ctx.target.hp <= 0) {
        ctx.log('Condition met: it KO\'d the target!');
        ctx.stat(ctx.caster, { speed: 1 });
      }
      return { };
    }
  }
];
```

## Testing

- `npm run test:switch -- fraymotifs` runs every fraymotif in the real UI, plus a registry check (a runner, a valid
  `targeting` and the three text fields for each entry).
- Headless tests of one fraymotif go in tools/switch-test in the fraymotifs suite (`SwitchDebug.runFraymotif`, and the
  debug helpers for forcing Math.random).
