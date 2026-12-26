// battleControllerFraymotifTargets.js: the target steps of a fraymotif, by its `targeting` kind (battle/fraymotifs/README.md).
// 'none' asks nothing; 'enemy' is the usual enemy pick (_withTarget); the rest ask in steps and hand the picks on:
//   ally      one living ally (the caster included)
//   any       one enemy or ally
//   ordered3  three enemies in order (1st, 2nd, 3rd); enemies picked earlier leave the list while there are 3 or more
//   bolts4    four enemy picks, one per bolt (red, yellow, green, blue); the same enemy may take several
//   blast     one enemy; the enemies within 1 and 2 slots of the pick light up (battleUIParty.js setBlastPreview)
//   potionThenEnemy  an ALCHEMIZE potion from the stock (battleUIPotions.js potionPick), then one enemy
// A step with a single candidate picks it at once (1 vs 1 never asks). proceed(picks) gets { target, targets, potionId }
// (null for 'none' and the plain 'enemy' pick, whose target is already set as the combat's enemy).
import { getFraymotifAbilities } from './battleFraymotifData.js';
import { fraymotifNeedsTarget } from './battleSquad.js';

const BOLT_NAMES = ['Red bolt', 'Yellow bolt', 'Green bolt', 'Blue bolt'];
const ORDINALS = ['1st', '2nd', '3rd'];

export const fraymotifTargetMethods = {
  // Runs the target steps of the fraymotif at abilityIndex, then proceed(picks). A fraymotif that cannot be cast goes back to
  // the menu with its reason (no steps are asked first).
  _withFraymotifTargets(abilityIndex, proceed) {
    const cs = this.combatSystem;
    const ability = cs.player && getFraymotifAbilities(cs.player.id)[abilityIndex];
    if (!ability) return;
    const why = cs.fraymotifBlockReason(abilityIndex);
    if (why !== true) { this._returnToFraymotifMenu(why); return; }
    if (!fraymotifNeedsTarget(ability)) { proceed(null); return; }

    const enemies = cs.livingEnemies();
    const allies = cs.livingAllies();
    const finish = (picks, extra = {}) => {
      const firstEnemy = picks.find((b) => cs.enemies.includes(b));
      if (firstEnemy) cs.setActors(cs.player, firstEnemy);
      this.battleUI.setActors(cs);
      proceed({ target: picks[0], targets: picks, ...extra });
    };

    switch (ability.targeting) {
      case 'enemy':
        this._withTarget(true, () => proceed(null));
        return;
      case 'ally':
        this._pickSteps(1, () => ({ candidates: allies, prompt: '==> Pick an ally' }), finish);
        return;
      case 'any':
        this._pickSteps(1, () => ({ candidates: [...enemies, ...allies], prompt: '==> Pick a target' }), finish);
        return;
      case 'blast':
        this._pickSteps(1, () => ({ candidates: enemies, prompt: '==> Pick the blast target', blast: true }), finish);
        return;
      case 'ordered3':
        this._pickSteps(3, (k, picks) => {
          const left = enemies.length >= 3 ? enemies.filter((e) => !picks.includes(e)) : enemies;
          return { candidates: left, prompt: `==> Pick the ${ORDINALS[k]} target` };
        }, finish);
        return;
      case 'bolts4':
        this._pickSteps(4, (k) => ({ candidates: enemies, prompt: `==> ${BOLT_NAMES[k]} → ?` }), finish);
        return;
      case 'potionThenEnemy':
        this._pickPotion(
          (potionId) => this._pickSteps(1, () => ({ candidates: enemies, prompt: '==> Pick an enemy' }),
            (picks) => finish(picks, { potionId })),
          () => this._reopenFraymotifMenu()
        );
        return;
      default:
        proceed(null);
    }
  },

  // Asks `count` picks in turn. stepFor(k, picksSoFar) gives { candidates, prompt, blast }. A step with one candidate picks it
  // without asking. Escape on any step goes back to the fraymotif menu. done(picks) when all are in.
  _pickSteps(count, stepFor, done, picks = []) {
    if (picks.length >= count) { done(picks); return; }
    const step = stepFor(picks.length, picks);
    const candidates = step.candidates || [];
    if (candidates.length === 0) { done(picks); return; }
    if (candidates.length === 1) {
      this._pickSteps(count, stepFor, done, [...picks, candidates[0]]);
      return;
    }
    this.battleUI.commandPrompt = step.prompt;
    this.battleUI.beginTargetSelect(candidates, candidates[0], {
      onMove: (b) => this._previewFraymotifTarget(b, step.blast),
      onPick: (b) => {
        this._previewFraymotifTarget(null, false);
        this._pickSteps(count, stepFor, done, [...picks, b]);
      },
      onCancel: () => {
        this._previewFraymotifTarget(null, false);
        this._reopenFraymotifMenu();
      }
    });
  },

  // The highlight of a target while it is moved to: an enemy becomes the acting pair's enemy (the strife commits to it), and a
  // blast shows the enemies in its radius.
  _previewFraymotifTarget(battler, blast) {
    const cs = this.combatSystem;
    if (battler && cs.enemies.includes(battler)) {
      cs.setActors(cs.player, battler);
      this.battleUI.setActors(cs);
    }
    this.battleUI.setBlastPreview(blast && battler && cs.enemies.includes(battler) ? battler : null);
  },

  // The ALCHEMIZE potion step of potionThenEnemy: the potion menu, with a pick callback instead of a drink.
  _pickPotion(onPick, onCancel) {
    this.battleUI.potionPick = {
      onPick: (potionId) => { this.battleUI.potionPick = null; onPick(potionId); },
      onCancel: () => { this.battleUI.potionPick = null; onCancel(); }
    };
    this.battleUI.showPotionUI();
    this.battleUI.commandPrompt = '==> Pick a POTION for the FRAYMOTIF...';
    this.battleUI.render();
  },

  _reopenFraymotifMenu() {
    this.battleUI.setActors(this.combatSystem);
    this.battleUI.showFraymotifUI();
  }
};
