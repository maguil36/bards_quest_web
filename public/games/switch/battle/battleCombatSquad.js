// battleCombatSquad.js: party / squad battles (up to 4 allies against up to 4 enemies) on top of the 1 vs 1 engine.
// The engine always acts on the pair `this.player` (the acting or defending ally) and `this.enemy` (the acting or
// targeted enemy). A squad battle keeps every combatant in `this.allies` / `this.enemies` and swaps the pair with
// setActors() before each action, so every move, strife option and Fraymotif runs the unchanged 1 vs 1 code.
// Methods are mixed into PokemonCombatSystem.prototype by battleCombat.js; `this` is the combat system.

import { nameDuplicates, MAX_SIDE } from './battleSquad.js';

export const squadMethods = {
  // squad = { allyIds: [...], enemies: [enemy data, ...] }: the extra allies and enemies of this fight.
  addSquad(squad) {
    for (const id of (squad.allyIds || []).slice(0, MAX_SIDE - 1)) {
      if (this.allies.some(a => a.id === id)) continue;
      this.allies.push(this.initBattler(true, id));
    }
    for (const data of (squad.enemies || []).slice(0, MAX_SIDE - 1)) {
      const foe = this.initBattler(false, null, data);
      this.attachEnemyGroup(foe);
      this.enemies.push(foe);
    }
    nameDuplicates(this.enemies);
    this.isSquad = this.allies.length > 1 || this.enemies.length > 1;
  },

  // Makes `ally` the acting / defending ally and `enemy` the acting / targeted enemy. The few per-character fields the
  // engine keeps on itself (block streak, last move) travel with the ally.
  setActors(ally, enemy) {
    if (ally && this.player !== ally) {
      if (this.player) {
        this.player._own = { blockStreak: this.blockStreak, playerLastMove: this.playerLastMove, playerMoveUsageCount: this.playerMoveUsageCount };
      }
      const own = ally._own || { blockStreak: 0, playerLastMove: null, playerMoveUsageCount: {} };
      this.blockStreak = own.blockStreak;
      this.playerLastMove = own.playerLastMove;
      this.playerMoveUsageCount = own.playerMoveUsageCount;
      this.player = ally;
    }
    if (enemy) this.enemy = enemy;
  },

  livingAllies() { return this.allies.filter(a => a.hp > 0); },
  livingEnemies() { return this.enemies.filter(e => e.hp > 0); },
  allEnemiesDown() { return this.enemies.every(e => e.hp <= 0); },
  allAlliesDown() { return this.allies.every(a => a.hp <= 0); },

  // The end-of-turn effects of a squad battle: each living ally's own, then each living enemy's own. Returns the log lines.
  handleEndOfTurnSquad() {
    const messages = [];
    const keep = { player: this.player, enemy: this.enemy };
    const anyEnemy = this.livingEnemies()[0] || this.enemies[0];
    for (const ally of this.livingAllies()) {
      this.setActors(ally, anyEnemy);
      messages.push(...this.handleEndOfTurn({ part: 'ally' }));
    }
    const anyAlly = this.livingAllies()[0] || this.allies[0];
    for (const foe of this.livingEnemies()) {
      this.setActors(anyAlly, foe);
      messages.push(...this.handleEndOfTurn({ part: 'enemy' }));
    }
    this.setActors(keep.player, keep.enemy);
    return messages;
  },

  // Writes every ally's HP and Fraymotif charge to the save. A fainted ally stays at 1 HP, so no one is carried out of a
  // fight unconscious (`faintedTo1`, used when the battle ends in a win or a flight).
  persistAllies({ faintedTo1 = false } = {}) {
    for (const ally of this.allies) {
      const rec = this.gameState.characters[ally.id] = this.gameState.characters[ally.id] || {};
      let hp = Math.max(0, Math.min(ally.maxHp, ally.hp));
      if (faintedTo1 && hp <= 0) hp = 1;
      rec.currentHp = hp;
      rec.fraymotifCharge = Math.min(1000, ally.fraymotifCharge || 0);
    }
  }
};
