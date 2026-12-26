# Fraymotif redesign: proposal for review

Status: proposal, 2026-12-20. Nothing is built yet. Edit this file and hand it back. Once you sign off, I'll change
the fraymotif data and the fraymotif menu tooltip to match.

## The new format

Every fraymotif is described in the same six lines, and the fraymotif menu shows exactly these lines when one is
hovered or focused:

```
Fraymotif name:
Cost:
Who is required:          (solo, or the caster + partner names; joint ones pool charge as now)
What it does base:
Special condition:
What it does if met:
```

Design rule: the base effect is already strong. The condition is hard to meet. Meeting it makes the move feel huge.

Engine changes this needs:
- A `condition` and a `bonus` on each fraymotif in `battleFraymotifData.js`.
- A "deals X+ damage" tracker: total damage the cast does across all its hits and targets.
- Hit-all-enemies support for fraymotifs. Strife options already have it for squad fights; fraymotifs don't yet.
- Counter windows ("until the end of this turn, each enemy that ..."). These reuse the AVENGE counter code.
- The tooltip in the battle UI renders the six lines.

Each character's condition follows their aspect, so each cast is a different kind of puzzle:

| Character | Aspect | Kind of condition |
|---|---|---|
| Alexis | Rage | Damage dealt by the cast (500+ / 1000+) |
| Tyson | Doom | Low HP, or a heavily debuffed enemy |
| Chloe | Life | HP totals, healing done |
| Isabela | Blood | Partner bonds: what an ally did this or last round |
| Opal | Space | Not being hit, or position/turn order |
| Nicholas | Light | Accuracy and crits: luck that's set up first |
| Austine | Mind | Prediction: reading the enemy's next move |

---

## Alexis (Thief of Rage): all solo. Your outline, rewritten into the format

All five are agreed. Bosses don't change costs or effects (agreed). The menu needs no "condition met" light; that's
already covered (agreed).

### Recommended costs for Alexis

| Fraymotif | Cost | Why |
|---|---|---|
| Fury Fugue | 1000 | Now gives ATK +2 every time, which lifts it from the weakest to average. |
| Tempest Tonic | 1000 | A strong defence: +2 evasion for 4 turns. Its counters only fire when enemies miss. |
| Vengeful Vibrato | 1000 | One turn of block and counter. Huge in a squad fight, about an AGGRIEVE in a 1v1. |
| Raucous Ritardando | 1200 | Clearly the best: a 2x hit plus DEF -1 every time. When the bonus lands, it hits every other enemy and drops their ACCURACY, ATK and SP.ATK, which cripples a whole squad. |
| Discordant Crescendo | 1000 | Grows with her deck. With only the whip and RPG it's 2 weak hits, but late in the game it's the strongest. Stealing weapons is how she pays for it. |

Decision: every Alexis fraymotif costs 1000.

### Fury Fugue (agreed)
- **Cost:** 1000
- **Who is required:** Alexis (solo)
- **What it does base:** Confuses ALL enemies for 3 of their turns; they also get +1 ATK for 4 turns. Then hits every
  enemy for 0.5x weapon power. Alexis gets ATK +2 (x2) once per cast, however many enemies there are (agreed). This replaces Opportunist's +1 here.
- **Special condition:** The hits deal 500+ damage in total.
- **What it does if met:** Every enemy also gets DEF -1 for 4 turns.

### Tempest Tonic (agreed: from the balance sheet)
- **Cost:** 1000
- **Who is required:** Alexis (solo)
- **What it does base:** EVASION +2 for 4 turns. Until the end of this turn, every enemy whose attack misses Alexis is
  hit back with a 1.5x power counter.
- **Special condition:** The counters deal 500+ damage in total this turn.
- **What it does if met:** SPEED +2 for 4 turns.
- **Priority:** +3, so the counter window opens before the enemies act (agreed).

### Vengeful Vibrato (agreed)
- **Cost:** 1000
- **Who is required:** Alexis (solo)
- **What it does base:** Priority 3. Each enemy hit on Alexis this turn is reduced by 50. Each enemy that attacks
  her is hit back for 1x power.
- **Special condition:** Her counters deal 500+ damage in total this turn.
- **What it does if met:** The enemy whose counter pushes the total over 500 takes an extra 2x power hit.

### Raucous Ritardando (agreed)
- **Cost:** 1000
- **Who is required:** Alexis (solo)
- **What it does base:** Hits one enemy for 2x power, and that enemy gets DEF -1 for 4 turns.
- **Special condition:** The hit deals 500+ damage.
- **What it does if met:** Every other enemy is hit for 1x power. Then, once after the whole sequence, all enemies
  get ACCURACY -1, ATK -1 and SP.ATK -1 for 4 turns. Opportunist still gives +1 ATK once.

### Discordant Crescendo (agreed)
- **Cost:** 1000
- **Who is required:** Alexis (solo)
- **What it does base:** One hit per weapon in her strife deck, each on a random enemy, using that weapon's own power
  and damage type.
- **Special condition:** Deals more than 1000 damage in total.
- **What it does if met:** +1 to every stat for 4 turns.

---

## The other six, redesigned in Alexis's style

Your rule: conditions can differ between characters, and damage dealt is fine when it suits the move. Each
fraymotif keeps its name and its partners. The old effect is shown for reference only; the new design starts from
what the name means, not from the old move. Each one is laid out as:

- **Was:** the old effect.
- **Name:** what the name means.
- **Plan:** the reasoning, step by step.
- **Six-line format:** the menu text.

All cost 1000 unless noted.

### Tyson (Page of Doom): stronger the closer things get to the end

#### Dire Dissonance
- **Was:** enemy DEF -2 and SP.DEF -2.
- **Name:** "dire" means dread; "dissonance" means clashing notes. Tyson makes the enemies clash with fate.
- **Plan:** It's a curse, so it should hit every enemy. A Page grows into power, so the curse should get worse the
  longer it lasts. Condition: the curse has to finish someone.
- **Cost:** 1000
- **Who is required:** Tyson (solo)
- **What it does base:** Every enemy gets DEF -1 and SP.DEF -1 for 4 turns, and is "Doomed" for 4 turns: it takes
  +10% damage from every source, rising by 10% each turn (+10, +20, +30, +40%).
- **Special condition:** A Doomed enemy is KO'd while the curse is active.
- **What it does if met:** The curse spreads. Every remaining enemy's Doom resets to 4 turns at its current
  percentage, and Tyson gets ATK +1.

#### Final Fugato
- **Was:** a 200-power special hit with DEF -1.
- **Name:** a "fugato" is a passage in the style of a fugue; "final" means a last stand.
- **Plan:** One big desperate hit that scales with how close Tyson is to death. Condition: it has to land the
  killing blow. The reward is surviving his own doom.
- **Cost:** 1000
- **Who is required:** Tyson (solo)
- **What it does base:** A special hit of 150 power, +25 power for every 10% of HP Tyson is missing (up to 375 at
  1 HP). It ignores the target's positive stages.
- **Special condition:** The hit KOs its target.
- **What it does if met:** "Last stand": for the rest of the battle, the next hit that would KO Tyson leaves him at
  1 HP instead (once).

#### Sombre Syncopation
- **Was:** enemy ATK -2 and SP.ATK -2.
- **Name:** syncopation puts the beat where you don't expect it. Tyson throws the enemies off rhythm.
- **Plan:** Mess with turn order. Enemies are slowed and weakened. Condition: Tyson has to be the slowest, which fits
  his low speed. The reward is a lost turn for them.
- **Cost:** 1000
- **Who is required:** Tyson (solo)
- **What it does base:** Every enemy gets ATK -1, SP.ATK -1 and SPEED -2 for 4 turns.
- **Special condition:** Tyson was slower than every enemy when he cast it (before the SPEED drop).
- **What it does if met:** Every enemy loses its next turn (flinch). Bosses too, since bosses don't change the rules.

#### Oblivion Oratorio (Tyson + Opal)
- **Was:** damage equal to 1.25x Tyson's missing HP, ignoring defence.
- **Name:** an oratorio is a grand choral work; oblivion means erasure. A two-voice piece that wipes something
  out.
- **Plan:** Keep the missing-HP damage, since that's the best part, and count both singers. Condition: the target
  is erased outright. The reward is that the leftover damage carries on to the next target.
- **Cost:** 1100
- **Who is required:** Tyson + Opal
- **What it does base:** Damage equal to 1x the combined missing HP of Tyson and Opal, ignoring defence, on one
  enemy.
- **Special condition:** The damage is more than the target's remaining HP.
- **What it does if met:** The excess damage carries over to the next enemy, then the next, until it's used up.

#### Crisis Chaconne (Tyson + Alexis)
- **Was:** 2 hits, +1 per enemy negative stage, at 0.8x power.
- **Name:** a chaconne is a set of variations over a repeating bass line. Pressure that keeps coming back.
- **Plan:** Keep "more hits the more broken the target is", since it pairs with Alexis's debuffs. Condition: damage
  dealt, to match Alexis. The reward renews the crisis.
- **Cost:** 1000
- **Who is required:** Tyson + Alexis
- **What it does base:** 2 hits, +1 hit per negative stage on the target (up to 7). Each hit is 0.8x power, and the
  hits alternate between Tyson and Alexis.
- **Special condition:** The hits deal 500+ damage in total.
- **What it does if met:** Every negative stage on the target resets to 4 turns, and Alexis gets ATK +1 (Opportunist,
  once).

### Chloe (Rogue of Life): takes life and shares it

#### Lush Legato
- **Was:** enemy ATK -1 and SP.ATK -1; Chloe DEF +1 and SP.DEF +1.
- **Name:** legato means smooth and connected; lush means overgrown. Healing that flows across the team.
- **Plan:** A team heal over time. Condition: a lot of healing. Overheal becomes shields, since a Rogue doesn't
  waste anything.
- **Cost:** 1000
- **Who is required:** Chloe (solo)
- **What it does base:** The whole team heals 15% of max HP now, then 5% per turn for 3 turns.
- **Special condition:** The first heal restores 300+ HP across the team.
- **What it does if met:** Every point of overheal becomes a shield on that ally. It absorbs damage and lasts 4
  turns.

#### Rejuvenating Recitative
- **Was:** a 100-power special hit that heals 50% of the damage.
- **Name:** a recitative is speech-like singing. Chloe "talks" the life out of the enemy.
- **Plan:** A drain strike whose healing is shared. Condition: damage dealt. The reward is a cleanse plus a buff.
- **Cost:** 1000
- **Who is required:** Chloe (solo)
- **What it does base:** A 120-power special hit. 50% of the damage is healed, split evenly across the team.
- **Special condition:** The hit deals 400+ damage.
- **What it does if met:** Every ally's negative stages are cleared, and the team gets SP.DEF +1 for 4 turns.

#### Vital Variation (Chloe + Austine)
- **Was:** averages Chloe's HP with the enemy's. This broke boss fights.
- **Name:** a variation is a theme reshaped. Life that is reshuffled.
- **Plan:** Keep the "steal life" idea, but as a percentage, so bosses aren't broken (bosses don't change the
  rules). Condition: the target is still healthy. The reward is a bigger steal, and Austine benefits too.
- **Cost:** 1000
- **Who is required:** Chloe + Austine
- **What it does base:** Steals 15% of the target's current HP. That much HP goes to whichever ally is lowest.
- **Special condition:** The target is above 75% HP.
- **What it does if met:** Steals 25%, split between Chloe and Austine, and Austine gets SP.ATK +1 for 4 turns.

#### Breathless Beat (Chloe + Isabela)
- **Was:** a 200-power hit that scales with Chloe's missing HP.
- **Name:** breathless means giving everything you have. A sacrifice.
- **Plan:** Chloe pays HP to hit every enemy. Condition: she's already low. The reward is that Isabela, the blood
  partner, covers the price.
- **Cost:** 1000
- **Who is required:** Chloe + Isabela
- **What it does base:** Chloe spends 30% of her max HP and deals 2x that amount to every enemy, ignoring defence.
  It can't drop her below 1 HP.
- **Special condition:** Chloe is under 30% HP before the cast.
- **What it does if met:** It costs her no HP, and Isabela heals the team for half the damage dealt.

#### Resonant Rise (Chloe + Nicholas)
- **Was:** the companion attacks at 3x 200 power; AMBUSH is locked for 4 turns.
- **Name:** resonance builds until it rises. The companion is powered up.
- **Plan:** A big companion strike. Condition: the companion has been fighting steadily. The reward is that it
  fights alongside them for a while.
- **Cost:** 1100
- **Who is required:** Chloe + Nicholas
- **What it does base:** A companion strike at 2x power (400). It always hits and ignores evasion.
- **Special condition:** The companion attacked in each of the last 2 rounds.
- **What it does if met:** The companion "rises": for 3 turns it makes an extra attack each turn, aimed at
  whatever Nicholas targets.

### Isabela (Sylph of Blood): heals through bonds, and makes them pay

#### Bloodborne Ballad
- **Was:** regenerates 12.5% per turn for 5 turns; stat drops are blocked.
- **Name:** "bloodborne" means carried in the blood. A slow, steady ballad.
- **Plan:** Team regeneration. Condition: the team gets hurt while it's active. The reward is that the blood they
  lose comes back at the enemy.
- **Cost:** 1000
- **Who is required:** Isabela (solo)
- **What it does base:** The team regenerates 10% of max HP per turn for 4 turns, and team stat drops are blocked
  while it lasts.
- **Special condition:** The team takes 400+ damage during those 4 turns.
- **What it does if met:** When it ends, 50% of the damage taken is dealt back, split across all enemies.

#### Crimson Cantata (Isabela + Alexis)
- **Was:** a 150-power hit with stat stages doubled.
- **Name:** a cantata is a sung story; crimson is blood. Blood paid for power.
- **Plan:** Both pay HP for an all-enemy hit. Condition: damage dealt, which suits Alexis. The reward is the blood
  coming back to them.
- **Cost:** 1000
- **Who is required:** Isabela + Alexis
- **What it does base:** Isabela and Alexis each pay 10% of their max HP. Then every enemy takes a 150-power special
  hit, with both casters' stat stages counted double.
- **Special condition:** The hits deal 500+ damage in total.
- **What it does if met:** Both casters heal for 25% of the damage dealt, and get ATK +1 for 4 turns.

#### Vein Vibrato (Isabela + Chloe)
- **Was:** enemy DEF -2 and SP.DEF -2; Isabela ATK/SP.ATK +2 and SPEED +1.
- **Name:** vibrato is a pulsing wobble, like a shared heartbeat. A blood bond.
- **Plan:** Link the two so they share damage and grow stronger together. Condition: the link has to take real
  punishment. The reward is a big shared buff.
- **Cost:** 1000
- **Who is required:** Isabela + Chloe
- **What it does base:** Isabela and Chloe are "linked" for 4 turns. Damage to either is split evenly between them,
  and both get ATK +1 and SP.ATK +1.
- **Special condition:** The link takes 400+ damage in total.
- **What it does if met:** Both get +2 to every stat for 4 turns, and the link breaks with no penalty.

#### Pulse Pizzicato (Isabela + Nicholas)
- **Was:** 3 hits at 1.2x power; her weapon effects are off for 3 turns.
- **Name:** pizzicato means plucked; a pulse is a heartbeat. Quick cuts that make the enemy bleed.
- **Plan:** Fast lifesteal hits. Condition: every hit lands, which uses Nicholas's accuracy. The reward is a bleed.
- **Cost:** 1000
- **Who is required:** Isabela + Nicholas
- **What it does base:** 4 quick hits at 0.75x power. Each one heals Isabela for 20% of its damage.
- **Special condition:** All 4 hits land.
- **What it does if met:** The target bleeds 8% of its max HP per turn for 4 turns, and Nicholas gets ACCURACY +1.

#### Scarlet Serenade (Isabela + Austine)
- **Was:** heals Isabela for 50% of her max HP.
- **Name:** a serenade is a song sung to someone. Devotion to one ally.
- **Plan:** A strong single-ally heal. Condition: that ally is down. The reward is the game's only revive. It's hard
  to set up, because it needs Austine alive and the charge.
- **Cost:** 1200
- **Who is required:** Isabela + Austine
- **What it does base:** One ally heals 40% of max HP and loses all negative stages.
- **Special condition:** The chosen ally is KO'd.
- **What it does if met:** That ally is revived at 30% HP.

### Opal (Knight of Space): controls the battlefield

#### Celestial Cadenza
- **Was:** a 130-power special hit; SP.ATK +1 and SP.DEF +1.
- **Name:** a cadenza is a flashy solo passage; celestial means the stars. Starfall.
- **Plan:** An all-enemy star strike. Condition: damage dealt. The reward is Opal blinking out of reach.
- **Cost:** 1000
- **Who is required:** Opal (solo)
- **What it does base:** A 120-power special hit on every enemy, plus SP.ATK +1 for 4 turns.
- **Special condition:** The hits deal 500+ damage in total.
- **What it does if met:** Opal teleports. She can't be targeted next round.

#### Spatial Sonata
- **Was:** DEF and SP.DEF count double for 5 turns.
- **Name:** a sonata is a structured piece; spatial means space. Opal claims the space around her team.
- **Plan:** A Knight protects. She takes every hit aimed at her allies, with defence to match. Condition: she
  absorbs a lot. The reward releases that force.
- **Cost:** 1100
- **Who is required:** Opal (solo)
- **What it does base:** For 3 turns, Opal's DEF and SP.DEF count double, and every single-target attack aimed at
  an ally hits her instead.
- **Special condition:** She takes 400+ damage while it's active.
- **What it does if met:** When it ends, a shockwave hits every enemy for 50% of the damage she absorbed.

#### Vortex Valse
- **Was:** a 90-power hit plus 6.25% residual damage for 5 turns.
- **Name:** a valse is a waltz, all spinning; a vortex pulls things in.
- **Plan:** Pull every enemy into a spinning vortex that keeps hurting them. Condition: it catches a crowd. The
  reward is that they stumble into each other.
- **Cost:** 1000
- **Who is required:** Opal (solo)
- **What it does base:** A 90-power special hit on every enemy, plus 6% residual damage per turn for 4 turns.
- **Special condition:** It hits 3 or more enemies.
- **What it does if met:** Every enemy hit is confused for 2 turns.

#### Quantum Quasi
- **Was:** a 1.5x weapon power hit; ATK -1 and DEF -1.
- **Name:** quantum means two states at once; quasi means "as if". A hit that is both kinds at the same time.
- **Plan:** One strike that counts as physical or special, whichever the target defends worse. Condition: damage
  dealt. The reward is the same strike again somewhere else.
- **Cost:** 1000
- **Who is required:** Opal (solo)
- **What it does base:** A 1.5x weapon power hit, using whichever of the target's DEF and SP.DEF is lower. It also
  does ATK -1 and DEF -1 for 4 turns.
- **Special condition:** The hit deals 400+ damage.
- **What it does if met:** The same strike lands on a second enemy at full power (or on the same one again in a
  1v1).

#### Cosmic Canon
- **Was:** a fixed 250-power hit; SPEED -1.
- **Name:** a canon is a round, where the same tune repeats.
- **Plan:** A big hit that echoes on later turns. Condition: Opal stays untouched between the echoes, which suits her
  evasion. The reward is full-power echoes.
- **Cost:** 1100
- **Who is required:** Opal (solo)
- **What it does base:** A 200-power physical hit, then an echo at the end of the next round at half power, on the
  same target.
- **Special condition:** Opal isn't hit between the cast and the echo.
- **What it does if met:** The echo hits at full power and echoes once more, at full power.

### Nicholas (Prince of Light): luck taken from others and spent big

#### Blinding Bolero
- **Was:** a 30-power hit, +3 priority, ACCURACY -3, flinch.
- **Name:** a bolero is a sharp Spanish dance with a steady beat; blinding is a flash.
- **Plan:** A fast flash that blinds the whole field. Condition: Nicholas is the fastest. The reward is that every
  enemy freezes.
- **Cost:** 900
- **Who is required:** Nicholas (solo)
- **What it does base:** +3 priority, no damage. Every enemy gets ACCURACY -2 for 4 turns, and the main target
  flinches.
- **Special condition:** Nicholas is faster than every enemy.
- **What it does if met:** Every enemy flinches.

#### Lucid Lament
- **Was:** a 1x weapon power hit; ACCURACY +2 and a guaranteed crit.
- **Name:** a lament mourns a loss; lucid means clear-headed. Each miss sharpens his aim.
- **Plan:** Turn Light Destroyer's misses into power. Condition: he has missed enough. The reward fixes his aim.
- **Cost:** 1000
- **Who is required:** Nicholas (solo)
- **What it does base:** A hit that always lands, at 1x weapon power, +50% for every shot he has missed this battle
  (up to 3x).
- **Special condition:** He has missed 3+ shots this battle.
- **What it does if met:** The hit crits. He gets ACCURACY +2 for 4 turns, and his miss counter resets.

#### Radiant Rhapsody
- **Was:** a 1x weapon power hit; SP.ATK +3.
- **Name:** a rhapsody is free and ecstatic; radiant is shining. A burst of light.
- **Plan:** An all-enemy light burst plus a buff. Condition: damage dealt. The reward shares the light with the team.
- **Cost:** 1000
- **Who is required:** Nicholas (solo)
- **What it does base:** A 0.75x weapon power special hit on every enemy, plus SP.ATK +2 for 4 turns.
- **Special condition:** The hits deal 500+ damage in total.
- **What it does if met:** The whole team gets SP.ATK +1 and ACCURACY +1 for 4 turns.

#### Solar Sforzando
- **Was:** a fixed 300-power hit that always hits.
- **Name:** sforzando means a sudden, forceful accent. A solar flare.
- **Plan:** The biggest single hit in the game, but it leaves him spent. Condition: it kills. The reward is no
  exhaustion.
- **Cost:** 1200
- **Who is required:** Nicholas (solo)
- **What it does base:** A fixed 350-power special hit that always hits. Nicholas then has to recharge and loses his
  next turn.
- **Special condition:** The hit KOs its target.
- **What it does if met:** No recharge, and he gets SPEED +1 for 4 turns.

#### Flare Fugue
- **Was:** 10 hits at 0.25x power, each rolling its own accuracy.
- **Name:** a fugue has many voices overlapping; a flare is scattered light.
- **Plan:** A spray of light across random enemies. Condition: nearly all of it lands. The reward is blinding
  burns.
- **Cost:** 1000
- **Who is required:** Nicholas (solo)
- **What it does base:** 10 hits at 0.3x weapon power, each on a random enemy and each rolling its own accuracy.
- **Special condition:** 8 or more hits land.
- **What it does if met:** Every enemy that was hit gets ACCURACY -1 and burns for 5% of its max HP per turn for
  4 turns.

### Austine (Mage of Mind): knows what's coming

#### Intellectual Interval
- **Was:** +1 to every stat.
- **Name:** an interval is the gap between notes. Austine finds the gap in the fight.
- **Plan:** A buff to every stat. Condition: nobody touches her before her next turn. The reward is acting in the
  gap: an extra turn.
- **Cost:** 1000
- **Who is required:** Austine (solo)
- **What it does base:** +1 to every stat for 4 turns. Tactician makes it +2.
- **Special condition:** Austine isn't hit before her next turn.
- **What it does if met:** She takes an extra turn right away at the start of the next round.

#### Cognitive Cadence
- **Was:** swaps DEF and SP.DEF with the enemy.
- **Name:** a cadence is how a phrase resolves. Austine settles the argument in her favour.
- **Plan:** Swap all stat stages with an enemy. Condition: the enemy had set itself up. The reward is the team
  sharing what she took.
- **Cost:** 1000
- **Who is required:** Austine (solo)
- **What it does base:** Swaps all stat stages (positive and negative) between Austine and one enemy.
- **Special condition:** The enemy had 3+ positive stages before the swap.
- **What it does if met:** The whole team also gets copies of the positive stages Austine took.

#### Cerebral Coda (Austine + Isabela)
- **Was:** a 1.5x weapon power hit using SP.DEF in place of SP.ATK.
- **Name:** a coda is the closing section. It grows stronger the longer the fight runs.
- **Plan:** A finisher that scales with the battle's length. Condition: damage dealt. The reward is Isabela healing
  the team from it.
- **Cost:** 1000
- **Who is required:** Austine + Isabela
- **What it does base:** A 1.5x weapon power special hit using Austine's SP.DEF in place of SP.ATK, +10% per round
  so far (up to +100%).
- **Special condition:** The hit deals 500+ damage.
- **What it does if met:** Isabela heals the whole team for 25% of the damage dealt.

#### Perceptive Pizzicato (Austine + Nicholas)
- **Was:** 3 hits at 0.75x power using DEF in place of ATK.
- **Name:** perceptive means she sees the openings; pizzicato means precise plucks.
- **Plan:** Precise hits that can't be dodged. Condition: she reads the enemy's next move correctly (a "read" pick
  on cast: attack, status or block). The reward is that every hit crits.
- **Cost:** 1000
- **Who is required:** Austine + Nicholas
- **What it does base:** 3 hits at 0.75x power using DEF in place of ATK. They ignore evasion. On cast, she
  predicts whether the enemy will attack, use a status move or block.
- **Special condition:** The read is right.
- **What it does if met:** Every hit crits.

#### Harmonic Hypothesis (Austine + Chloe)
- **Was:** swaps ATK and SP.ATK with the enemy.
- **Name:** a hypothesis is a prediction to test; harmonic means the two of them in tune.
- **Plan:** Predict the enemy's move. Even a wrong guess buffs the pair. Condition: the guess is right. The reward
  turns the enemy's move against it.
- **Cost:** 1000
- **Who is required:** Austine + Chloe
- **What it does base:** +3 priority. Austine and Chloe get ATK +1 and SP.ATK +1 for 4 turns, and Austine predicts
  the target's move (attack, status or block).
- **Special condition:** The read is right.
- **What it does if met:** The enemy's move is cancelled and turned back on it: its attack hits itself, its status
  move lands on itself, or its block breaks and it takes DEF -2.

### Victor
He has no fraymotifs yet. Leave him alone until his story role is decided.

---

## New mechanics this needs (build list)

- Hits on all enemies, or on random enemies.
- A damage-dealt total for the cast.
- Counter windows: Tempest Tonic and Vengeful Vibrato.
- Delayed effects: Cosmic Canon's echo, Bloodborne Ballad's payback, Spatial Sonata's shockwave.
- Effects that last for a set time:
  - Dire Dissonance's Doom.
  - The Vein Vibrato link.
  - Bleed and burn damage over time.
  - Shields.
  - Spatial Sonata's redirect.
  - Opal being untargetable.
  - The extra companion attacks.
- Tyson's "last stand" survive at 1 HP.
- Revive (Scarlet Serenade).
- An extra turn (Intellectual Interval).
- The "read" pick for Austine: a small three-button menu on cast.
- A miss counter for Nicholas, and a recharge turn.
- The six-line tooltip.

---

## Granular spec sheet (all 35)

Every number the build needs, one table per character with one column per fraymotif. Edit any cell.

Notes on the fields:
- **Power:** "x" means a multiple of weapon power; a bare number is fixed power.
- **Accuracy:** "weapon" means the equipped weapon's accuracy.
- **Durations:** "4t" means the caster's next 4 turns.
- **Condition:** each one says when it is checked.

### Alexis (all solo)

| | Fury Fugue | Tempest Tonic | Vengeful Vibrato | Raucous Ritardando | Discordant Crescendo |
|---|---|---|---|---|---|
| Cost | 1000 | 1000 | 1000 | 1000 | 1000 |
| Type | physical | status + counter | status + counter | physical | each weapon's own type |
| Target | all enemies | self | self | one enemy | a random enemy per hit |
| Priority | 0 | +3 | +3 | 0 | 0 |
| Power / hits | 0.5x, 1 hit each | counters 1.5x | counters 1x | 2x | 1 hit per deck weapon, at that weapon's own power |
| Accuracy | weapon | counters always hit | counters always hit | weapon | each weapon's own |
| Base | All enemies confused 3t (25% self-hit) and ATK +1 4t; Alexis ATK +2 4t | Alexis EVASION +2 4t; this turn, each enemy that misses her takes a counter | This turn, each hit on her is -50 damage; each attacker takes a counter | Target DEF -1 4t | the hits |
| Condition (when checked) | hits total 500+ (after the last hit) | counters total 500+ (end of round) | counters total 500+ (the moment it's crossed) | the hit deals 500+ (on hit) | hits total over 1000 (after the last hit) |
| Bonus | All enemies DEF -1 4t | Alexis SPEED +2 4t | the enemy whose counter crossed 500 takes an extra 2x hit at once | Every other enemy takes a 1x hit; then, once, all enemies ACCURACY -1, ATK -1, SP.ATK -1 4t | Alexis +1 to every stat 4t |
| Opportunist | none (replaced by the +2) | none | none | +1 once | n/a |
| Notes | Confusion refreshes, doesn't stack | Removes the old 3-turn lock | Doesn't stack with AVENGE's block (agreed) | In a 1v1 the bonus is just the debuffs | Old 3-turn lock removed (agreed) |

### Tyson

| | Dire Dissonance | Final Fugato | Sombre Syncopation | Oblivion Oratorio | Crisis Chaconne |
|---|---|---|---|---|---|
| Cost | 1000 | 1000 | 1000 | 1100 | 1000 |
| Who | solo | solo | solo | + Opal | + Alexis |
| Type | status | special | status | special (true damage) | physical |
| Target | all enemies | one enemy | all enemies | one enemy, overflow chains | one enemy |
| Priority | 0 | 0 | 0 | 0 | 0 |
| Power / hits | n/a | 150, +25 per 10% of HP missing (max 375) | n/a | 1x combined missing HP of Tyson and Opal | 2 + 1 per negative stage on target (max 7), 0.8x each, alternating Tyson and Alexis |
| Accuracy | always | 100 | always | always | weapon |
| Base | All enemies DEF -1, SP.DEF -1 4t, and Doomed 4t (+10/20/30/40% damage taken) | The hit ignores the target's positive stages | All enemies ATK -1, SP.ATK -1, SPEED -2 4t | Ignores defence | the hits |
| Condition (when checked) | A Doomed enemy is KO'd (any time in the 4t) | the hit KOs (on hit) | Tyson slower than every enemy (at cast, before the SPEED drop) | damage beyond the target's remaining HP (on hit) | hits total 500+ (after the last hit) |
| Bonus | Doom resets to 4t on all survivors, keeping its %; Tyson ATK +1 4t | Last stand: the next lethal hit leaves Tyson at 1 HP (once per battle) | Every enemy flinches next turn | The excess carries on to the next enemy, and onward | Target's negative stages reset to 4t; Alexis ATK +1 |
| Notes | Doom doesn't stack with itself | Doomed stops crits: the hit can't crit | Works on bosses too | Uses current HP at cast | The hit cap was 5, now 7 |

### Chloe

| | Lush Legato | Rejuvenating Recitative | Vital Variation | Breathless Beat | Resonant Rise |
|---|---|---|---|---|---|
| Cost | 1000 | 1000 | 1000 | 1000 | 1100 |
| Who | solo | solo | + Austine | + Isabela | + Nicholas |
| Type | heal | special | drain | true damage | physical (companion) |
| Target | team | one enemy | one enemy + the lowest ally | all enemies | one enemy |
| Priority | 0 | 0 | 0 | 0 | 0 (no -1) |
| Power / hits | heals 15% max HP now, then 5%/turn for 3t | 120 | 15% of target's current HP | 2x the HP she pays | 400 (2x companion) |
| Accuracy | n/a | 100 | always | always | always, ignores evasion |
| Base | the heals | 50% of damage healed, split across the team | Stolen HP goes to the lowest ally | Pays 30% max HP (can't go below 1) | the hit |
| Condition (when checked) | First heal restores 300+ HP (on cast) | the hit deals 400+ (on hit) | target above 75% HP (at cast) | Chloe under 30% HP (at cast) | companion attacked in each of the last 2 rounds (at cast) |
| Bonus | Overheal becomes a shield per ally, 4t | Team negative stages cleared; team SP.DEF +1 4t | Steals 25% instead, split Chloe/Austine; Austine SP.ATK +1 4t | No HP cost; Isabela heals the team for 50% of the damage | Companion makes an extra attack each turn for 3t, on Nicholas's target |
| Notes | Shields don't stack, highest wins | | Replaces the HP averaging (no longer breaks bosses) | | Doesn't lock AMBUSH any more |

### Isabela

| | Bloodborne Ballad | Crimson Cantata | Vein Vibrato | Pulse Pizzicato | Scarlet Serenade |
|---|---|---|---|---|---|
| Cost | 1000 | 1000 | 1000 | 1000 | 1200 |
| Who | solo | + Alexis | + Chloe | + Nicholas | + Austine |
| Type | heal over time | special | status (link) | physical | heal / revive |
| Target | team | all enemies | Isabela + Chloe | one enemy | one ally (KO'd allowed) |
| Priority | 0 | 0 | 0 | +1 | 0 |
| Power / hits | 10% max HP/turn for 4t | 150, both casters' stages counted double | n/a | 4 hits at 0.75x | 40% max HP |
| Accuracy | n/a | 100 | n/a | weapon, per hit | n/a |
| Base | Team regenerates; team stat drops blocked 4t | Both casters pay 10% max HP first | Linked 4t: damage to either is split 50/50; both ATK +1, SP.ATK +1 | Each hit heals Isabela 20% of its damage | Ally heals and loses all negative stages |
| Condition (when checked) | team takes 400+ damage in the 4t (when the effect ends) | hits total 500+ (after the last hit) | link takes 400+ in total (the moment it's crossed) | all 4 hits land (after the last hit) | ally is KO'd (at cast) |
| Bonus | 50% of the damage taken is dealt back, split across the enemies | Both heal 25% of the damage; both ATK +1 4t | Both +2 to every stat 4t; the link ends | Target bleeds 8% max HP/turn for 4t; Nicholas ACCURACY +1 4t | Revive at 30% HP |
| Notes | Payback ignores defence | | The link ends early if either is KO'd | | The only revive in the game |

### Opal (all solo)

| | Celestial Cadenza | Spatial Sonata | Vortex Valse | Quantum Quasi | Cosmic Canon |
|---|---|---|---|---|---|
| Cost | 1000 | 1100 | 1000 | 1000 | 1100 |
| Type | special | status | special | best of physical or special | physical |
| Target | all enemies | self (guards the team) | all enemies | one enemy (+1 on the bonus) | one enemy |
| Priority | 0 | +3 | 0 | +1 | 0 |
| Power / hits | 120 each | n/a | 90 each, plus 6%/turn residual for 4t | 1.5x, against the lower of DEF and SP.DEF | 200, echoes next round at 100 |
| Accuracy | 100 | n/a | 100 | weapon | weapon |
| Base | Opal SP.ATK +1 4t | 3t: her DEF/SP.DEF count double; single-target hits on allies go to her | the hits + residual | Target ATK -1, DEF -1 4t | the hit + echo |
| Condition (when checked) | hits total 500+ (after the last hit) | she takes 400+ in the 3t (when it ends) | hits 3+ enemies (after the hits) | the hit deals 400+ (on hit) | Opal not hit before the echo (at the echo) |
| Bonus | Opal can't be targeted next round | A shockwave hits all enemies for 50% of the damage she absorbed | All enemies hit are confused 2t | The same strike hits a second enemy (or the same one again in a 1v1) | The echo hits at 200 and echoes once more at 200 |
| Notes | Teleport fits her ability | Area hits aren't redirected | | Uses JUJU as normal | Echo uses her current stats |

### Nicholas (all solo)

| | Blinding Bolero | Lucid Lament | Radiant Rhapsody | Solar Sforzando | Flare Fugue |
|---|---|---|---|---|---|
| Cost | 900 | 1000 | 1000 | 1200 | 1000 |
| Type | status | special | special | special | special |
| Target | all enemies | one enemy | all enemies | one enemy | a random enemy per hit |
| Priority | +3 | 0 | 0 | 0 | 0 |
| Power / hits | none | 1x, +50% per miss this battle (max 3x) | 0.75x each | fixed 350 | 10 hits at 0.3x |
| Accuracy | always | always | weapon (with Light Destroyer) | always | weapon, per hit |
| Base | All enemies ACCURACY -2 4t; the main target flinches | the hit | Nicholas SP.ATK +2 4t | Nicholas then loses his next turn (recharge) | the hits |
| Condition (when checked) | faster than every enemy (at cast) | 3+ misses this battle (at cast) | hits total 500+ (after the last hit) | the hit KOs (on hit) | 8+ hits land (after the last hit) |
| Bonus | Every enemy flinches | The hit crits; ACCURACY +2 4t; miss count resets | Team SP.ATK +1, ACCURACY +1 4t | No recharge; SPEED +1 4t | Each enemy hit gets ACCURACY -1 and burns 5% max HP/turn for 4t |
| Notes | | Needs a miss counter | | Light Destroyer's x2 doesn't apply (fixed power) | |

### Austine

| | Intellectual Interval | Cognitive Cadence | Cerebral Coda | Perceptive Pizzicato | Harmonic Hypothesis |
|---|---|---|---|---|---|
| Cost | 1000 | 1000 | 1000 | 1000 | 1000 |
| Who | solo | solo | + Isabela | + Nicholas | + Chloe |
| Type | status | status | special | physical | status |
| Target | self | one enemy | one enemy | one enemy | one enemy |
| Priority | 0 | 0 | 0 | 0 | +3 |
| Power / hits | n/a | n/a | 1.5x using SP.DEF, +10% per round so far (max +100%) | 3 hits at 0.75x using DEF | n/a |
| Accuracy | n/a | always | 100 | ignores evasion | n/a |
| Base | +1 every stat 4t (+2 with Tactician) | Swap all stat stages, plus and minus, with the target | the hit | the hits; she also picks a read (attack, status or block) | Austine and Chloe ATK +1, SP.ATK +1 4t; she also picks a read |
| Condition (when checked) | Austine not hit before her next turn (start of her next turn) | target had 3+ positive stages (at cast) | the hit deals 500+ (on hit) | the read matches the target's move this round | the read matches the target's move this round |
| Bonus | She takes an extra turn right away | The team gets copies of the positive stages she took | Isabela heals the team for 25% of the damage | Every hit crits | Its move is turned back on it: an attack hits itself, a status move lands on itself, a block breaks with DEF -2 |
| Notes | Tactician doubles it | Tactician doesn't double a swap | | Reads are checked after the enemy picks its move | Wrong read: base only |
