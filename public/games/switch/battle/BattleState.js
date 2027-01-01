// BattleState.js: battle session state (the combatants and squad) and the battle summary.
export class BattleState {
    constructor() {
        this.playerCharacter = null;
        this.enemy = null;
        this.squad = null;
    }

    // `squad` (optional): { allyIds, enemies } of a party / squad battle, reported back in the summary.
    startBattle(playerData, enemyData, squad = null) {
        this.playerCharacter = { ...playerData };
        this.enemy = { ...enemyData };
        this.squad = squad ? { allyIds: [...(squad.allyIds || [])], enemies: (squad.enemies || []).map(e => ({ ...e })) } : null;
    }

    endBattle() {
        const battleSummary = {
            enemy: this.enemy,
            playerCharacter: this.playerCharacter,
            squad: this.squad
        };

        this.playerCharacter = null;
        this.enemy = null;
        this.squad = null;

        return battleSummary;
    }
}
