// mapObstacleRules.js: the rules for obstacles and gates as pure functions (no game state), so the game, the
// guards and the mechanics check (map/checkMapMechanics.mjs) read them the same way.
//   gateWanted:            is a gate open for this signal state? (`opens` on, `closes` off, or any `alsoOpens` on)
//   obstacleIsSolid:       does an obstacle stop a walker?
//   obstacleBlocksSight:   does it stop a shot or Opal's teleport line? (throughBars: the teleport)
//   obstacleBlocksGuardSight: does it stop a guard's view?
// Docs: docs/game-switch-map-interactions.md ("Gates, bars and sight").

// A gate is open when every `opens` signal is on and no `closes` signal is on, or when any `alsoOpens` signal is on.
// `isOn(name)` says whether a signal is on. Empty `opens` and `closes` count as satisfied.
export function gateWanted(gate, isOn) {
    const mainOpen = (gate.opens || []).every(isOn) && !(gate.closes || []).some(isOn);
    return mainOpen || (gate.alsoOpens || []).some(isOn);
}

// Solid until broken (or, for a gate, until open). A shutter is never walkable: its open state only lets sight through.
export function obstacleIsSolid(o) {
    if (o.broken) return false;
    if (o.type === 'gate') return o.shutter ? true : o.open !== true;
    return true;
}

// Sight for shots and Opal's teleport line. Bars never block. A solid gate and a shutter block while shut. A default
// gate blocks a shot but not a teleport (throughBars). Everything else solid blocks both.
export function obstacleBlocksSight(o, throughBars = false) {
    if (o.broken || o.type === 'bars') return false;
    if (o.type === 'gate') {
        if (o.solid || o.shutter) return o.open !== true;
        return !throughBars && o.open !== true;
    }
    return obstacleIsSolid(o);
}

// A guard's view. Bars and an open shutter let a guard see through; solid and shutter gates block while shut. Default
// gates block as they always have (an open default gate included), so existing floors play the same.
export function obstacleBlocksGuardSight(o) {
    if (o.broken || o.type === 'bars') return false;
    if (o.type === 'gate' && (o.solid || o.shutter)) return o.open !== true;
    return true;
}
