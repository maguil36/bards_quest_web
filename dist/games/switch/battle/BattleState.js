// BattleState.js: battle session state (in combat, combatants, turn and damage counts) and the battle summary.
export class BattleState {
    constructor(config = {}) {
        this.inCombat = false;
        this.currentAgent = null;
        
        this.playerCharacter = null;
        this.enemy = null;
        
        this.spawnPosition = config.spawnPosition || { x: 0, y: 0 };
        this.canEscape = config.canEscape !== false;
        
        this.turnCount = 0;
        this.damageDealt = 0;
        this.damageTaken = 0;
        this.battleStartTime = null;
    }
    
    // `squad` (optional): { allyIds, enemies } of a party / squad battle, reported back in the summary.
    startBattle(playerData, enemyData, agent, squad = null) {
        this.inCombat = true;
        this.currentAgent = agent;
        this.playerCharacter = { ...playerData };
        this.enemy = { ...enemyData };
        this.squad = squad ? { allyIds: [...(squad.allyIds || [])], enemies: (squad.enemies || []).map(e => ({ ...e })) } : null;
        this.turnCount = 0;
        this.damageDealt = 0;
        this.damageTaken = 0;
        this.battleStartTime = Date.now();
    }
    
    endBattle(result = {}) {
        const battleDuration = this.battleStartTime ? Date.now() - this.battleStartTime : 0;
        const battleSummary = {
            won: result.won || false,
            turnCount: this.turnCount,
            damageDealt: this.damageDealt,
            damageTaken: this.damageTaken,
            duration: battleDuration,
            escaped: result.escaped || false,
            enemy: this.enemy,
            playerCharacter: this.playerCharacter,
            squad: this.squad
        };
        
        this.inCombat = false;
        this.currentAgent = null;
        this.playerCharacter = null;
        this.enemy = null;
        this.squad = null;
        this.turnCount = 0;
        this.damageDealt = 0;
        this.damageTaken = 0;
        this.battleStartTime = null;
        
        return battleSummary;
    }
    
    getBattleSnapshot() {
        return {
            inCombat: this.inCombat,
            playerHealth: this.playerCharacter?.health || 0,
            playerMaxHealth: this.playerCharacter?.maxHealth || 0,
            enemyHealth: this.enemy?.health || 0,
            enemyMaxHealth: this.enemy?.maxHealth || 0,
            turnCount: this.turnCount,
            canEscape: this.canEscape,
            currentAgent: this.currentAgent
        };
    }
    
    isInCombat() {
        return this.inCombat;
    }
    
    getCurrentAgent() {
        return this.currentAgent;
    }
    
    setCurrentAgent(agent) {
        this.currentAgent = agent;
    }
}
