// mapCharacterItems.js: inventory checks, the drops and rewards a won or lost fight leaves on GameState (Courtyard Droll's
// item, guard and boss grist, weapons, levels, bridges). A method object (characterItemMethods) that mapCharacters.js mixes
// into GameState, so `this` is the GameState.

import { GAME_CONSTANTS } from '../constants.js';
import { gristType, formatGristAmount } from './mapGrist.js';

export const characterItemMethods = {
  hasInInventory(characterId, item) {
    return this.inventory[characterId]?.includes(item) || false;
  },

  // A transient walker (2F stair guard) is beaten: count it, but don't save anything about it.
  defeatTransientAgent() {
    this.combatStats.agentsDefeated++;
    this.pendingCombat = null;
    this.save();
  },

  // Courtyard Droll's drop (the guard's `drops`, map/mapData.js agentAt): the item lands on the guard's tile as a floor item
  // (gs.floorItems, saved) and is picked up with SPACE like any other. `lastDrop` tells GameOrchestrator to show the line.
  dropGuardItem(agent) {
    const t = GAME_CONSTANTS.TILE_SIZE;
    if (!Array.isArray(this.floorItems)) return;
    const col = Math.round(agent.x / t);
    const row = Math.round(agent.y / t);
    this.floorItems.push({ id: `drop:${agent.floor}:${col}:${row}`, floor: agent.floor, x: col, y: row, item: agent.drops });
    this.lastDrop = { item: agent.drops, boss: agent.type, px: agent.x, py: agent.y };
  },

  defeatAgent(agentX = null, agentY = null, agent = null) {
    this.combatStats.agentsDefeated++;
    if (agentX !== null && agentY !== null) {
      const agentKey = `${agentX}_${agentY}`;
      if (!this.defeatedAgents.includes(agentKey)) {
        this.defeatedAgents.push(agentKey);
        // The first win only: a guard with a drop (Courtyard Droll) drops it once (dropGuardItem).
        if (agent && agent.drops) this.dropGuardItem(agent);
      }
      this.alertedAgents = (this.alertedAgents || []).filter(k => k !== agentKey);
      this.chasingAgents = (this.chasingAgents || []).filter(k => k !== agentKey);
      this.pendingCombat = null;
      this.save();
    }
  },

  // Grist from a won battle (Homestuck): a guard gives 200 Build and 150 of one random type; a boss gives 1,000 Build
  // and 500 each of two different types. It pays into the current character's cache. What does not fit is lost and
  // its part is marked "(cache full)". Returns the floating-label text. Does not save.
  battleGristDrop(isBoss) {
    const types = ['garnet', 'ruby', 'shale', 'amber', 'cobalt', 'quartz', 'rust', 'sulfur', 'diamond'];
    const charId = this.currentCharacter;
    const build = isBoss ? 1000 : 200;
    const each = isBoss ? 500 : 150;
    // Adds one part and says how much of it fitted in the cache.
    const part = (type, offered, label) => {
      const before = this.getGrist(type, charId);
      const added = this.addGrist(type, offered, charId) - before;
      return `+${formatGristAmount(added)} ${label}${added < offered ? ' (cache full)' : ''}`;
    };
    const parts = [part('build', build, 'Build')];
    for (let n = isBoss ? 2 : 1; n > 0; n--) {
      const id = types.splice(Math.floor(Math.random() * types.length), 1)[0];
      parts.push(part(id, each, `${gristType(id).name} grist`));
    }
    return parts.join(', ');
  },

  addWeapon(weaponId) {
    if (!this.combatStats.weaponsCollected.includes(weaponId)) {
      this.combatStats.weaponsCollected.push(weaponId);
    }
  },

  levelUp() {
    this.combatStats.level++;
  },

  buildBridge(bridgeId) {
    if (!this.buildProgress.bridgesBuilt.includes(bridgeId)) {
      this.buildProgress.bridgesBuilt.push(bridgeId);
      return true;
    }
    return false;
  }
};
