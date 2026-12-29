# Black King audio

Every sound and track is a placeholder until the user replaces it. So far only `battle` is real. Replace a file by dropping in an `.mp3` with the same name. `audio.js` tries `.mp3` first and falls back to `.wav`, so the `.wav` files can stay or go.

Regenerate the placeholders with `node public/games/black-king/audio/make-dummies.mjs`. The total stays under 8 MB.

## Music (`music/`)

Streamed through an `<audio>` element. Each fraymotif track plays while its countdown runs, and its length sets the countdown unless `data/fraymotifs.js` gives a number.

| File | Used for |
|---|---|
| `fury-fugue` | Fury Fugue (motif 1), 30 s |
| `tempest-tonic` | Tempest Tonic (motif 2), 30 s |
| `vengeful-vibrato` | Vengeful Vibrato (motif 3), 30 s |
| `raucous-ritardando` | Raucous Ritardando (motif 4), 30 s |
| `discordant-crescendo` | Discordant Crescendo (motif 5), 30 s |
| `battle` | The battle loop during waves. `battle.mp3` is "Skaian Skirmish", 2:09, loops. `battle.wav` is the old placeholder. Started with `playMusic('battle')` |

A mastered song is much louder than the sound effects. Set its level in `MUSIC_GAIN` in `audio.js` (0 to 1, tracks not listed play at 1).

## Sound effects (`sfx/`)

Decoded once into WebAudio buffers, at most 16 at a time. Each plays with a slight random pitch change. The table from event to sound is `EVENT_SFX` in `audio.js`.

| File | Event that plays it |
|---|---|
| `swing-light` | `swing` with a light move |
| `swing-heavy` | `swing` with a heavy move (H, E, AS, LA) |
| `hit-light` | `hit`, light |
| `hit-heavy` | `hit`, heavy |
| `parry` | `parry` |
| `block` | `blocked` |
| `abuse` | `abuseStart` |
| `jump` | `jump` |
| `land` | `land` |
| `swap` | `weaponSwap` |
| `hurt` | `playerHurt` |
| `scared` | `scared` |
| `rally` | `rally` |
| `windup` | `windup` |
| `explosion` | `explosion` |
| `shot` | `shot` |
| `heal` | `heal` |
| `wave-start` | `waveStart` |
| `wave-clear` | `waveClear` |

Missing files are silent and never throw.
