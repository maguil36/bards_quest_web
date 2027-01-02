// debug/index.js: debug mode entry, imported by game.js only with ?debug=1; builds window.SwitchDebug (docs/game-switch-debug.md).
import { createCore } from './debugCore.js';
import { createBattle } from './debugBattle.js';
import { createAI } from './debugAI.js';
import { createSeen } from './debugSeen.js';
import { createPanel } from './debugPanel.js';

function collectPageErrors() {
    const dbg = window.__swDbg = { errors: [], csp: [] };
    window.addEventListener('error', (e) => dbg.errors.push(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
    window.addEventListener('unhandledrejection', (e) => dbg.errors.push(`unhandled rejection: ${e.reason?.message || e.reason}`));
    window.addEventListener('securitypolicyviolation', (e) => dbg.csp.push(`${e.violatedDirective} ${e.blockedURI}`.trim()));
    const origError = console.error;
    console.error = (...a) => { dbg.errors.push(`console.error: ${a.map(String).join(' ').slice(0, 200)}`); origError.apply(console, a); };
}

function linkStyles() {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('../css/switch-debug.css', import.meta.url).href;
    document.head.appendChild(link);
}

export function installDebug(game) {
    collectPageErrors();
    linkStyles();
    const core = createCore(game);
    const battle = createBattle(game, core);
    const ai = createAI(game, core);
    const seen = createSeen(game);

    // Noclip for fights: guards stop spotting the player, and an encounter that was about to start is dropped.
    const detect = game.mapAI.checkAgentDetection.bind(game.mapAI);
    game.mapAI.checkAgentDetection = (a) => { if (!core.flags.noEncounters) detect(a); };
    const encounter = game.startEncounterDialogue.bind(game);
    game.startEncounterDialogue = (a) => {
        if (!core.flags.noEncounters) { encounter(a); return; }
        a.chasing = false; a.alerted = false; a.encounterStarted = false; game.playerFrozen = false;
    };
    // A fresh player battler each fight: keep god mode armed.
    const startCombat = game.combatSystem.startCombat.bind(game.combatSystem);
    game.combatSystem.startCombat = (...args) => { const r = startCombat(...args); core.armGod(); return r; };

    const api = { ...core, ...battle, ...ai, ...seen, ready: core.whenReady() };
    delete api.whenReady;
    // ?debug=1&preset=all: everyone playable (Victor too), God and No fights on. For looking around, e.g. every sylladex.
    // Nothing of it is saved and the save is never deleted, so a link with it cannot change anyone's game.
    const presetAll = /[?&]preset=all\b/.test(location.search);
    if (presetAll) {
        core.flags.god = true;
        core.flags.noEncounters = true;
        game.gameState.saveLocked = true;
        game.gameState.wipeSave = () => {};
    }
    api.panel = createPanel(api);
    window.SwitchDebug = api;
    if (presetAll) api.ready.then(() => { api.unlockAll({ victor: true }); api.god(true); api.noEncounters(true); });
    return api;
}
