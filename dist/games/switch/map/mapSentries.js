// The two spire sentries on 2F. A Derse guard stands on each spire stair of base2, facing into the hall, while the
// character you play is barred from the spires (spireState below):
//   'closed'      Opal's part is not done (GameState.opalPartDone): sentries for everyone, nobody goes up.
//   'opalBarred'  her part is done, but Alexis has not talked to her since: sentries only while you play Opal.
//   'open'        her part is done and Alexis (played) has talked to her since: no sentries, Opal climbs too.
// A sentry is a normal guard object (it is drawn and fought like one) with `transient: true` and `sentry: true`, so it
// is never saved. It never spots, chases or starts a fight by itself (mapAI skips it); the fight starts when SPACE is
// pressed facing it (MapInteractions.handleSentryInteraction). It is solid, so the stair under it can't be reached.
// A beaten sentry is replaced at once by one that walks in from just off the map, faster than the player walks,
// and the stair tile is reserved for it meanwhile (reservedStairs()).
// Positions are floor-local tile coords. Docs: docs/game-switch-map-towers.md ("Opal's limits", "Spire sentries").

// Floors above the 2F concourse.
export const SPIRE_FLOORS = new Set(['west3', 'west4', 'west5', 'east3', 'east4', 'skia']);

// Which of the three states the spires are in (see the top of this file). `gs` is the GameState.
export function spireState(gs) {
    if (!gs?.opalPartDone?.()) return 'closed';
    return gs.alexisMetOpalAfterQuest ? 'open' : 'opalBarred';
}

// True while `characterId` is kept off the spires: the sentries stand while they are the character you play.
export function barredFromSpires(gs, characterId) {
    const state = spireState(gs);
    return state === 'closed' || (state === 'opalBarred' && characterId === 'opal');
}

// Does this stair refuse this character (the silent backstop behind the sentries, game.stairRefusedFor)?
// 'closed': only the stairs from a base floor up into a spire, so anyone already up there (an old save) can come down.
// 'opalBarred': Opal on every stair to or from a spire floor. 'open': none.
export function spireStairRefused(gs, stair, characterId) {
    const state = spireState(gs);
    if (state === 'open') return false;
    if (state === 'closed') return !SPIRE_FLOORS.has(stair.floor) && SPIRE_FLOORS.has(stair.to);
    return characterId === 'opal' && (SPIRE_FLOORS.has(stair.floor) || SPIRE_FLOORS.has(stair.to));
}

export const SENTRY_FLOOR = 'base2';
export const SENTRY_SPEED = 3; // the player walks at 2
export const SENTRY_POSTS = [
    // West Spire stair (0,10), entered from the void tile west of the floor; faces east into the hall.
    { stair: [0, 10], from: [-1, 10], dir: 'right' },
    // East Spire stair (65,10), entered from the void tile east of the floor; faces west.
    { stair: [65, 10], from: [66, 10], dir: 'left' },
];

export class MapSentries {
    constructor(game) {
        this.game = game;
        this.sentries = SENTRY_POSTS.map(() => null);
        // True for a post whose sentry was beaten: its replacement walks in instead of appearing on the stair.
        this.beaten = SENTRY_POSTS.map(() => false);
    }

    // Sentries stand on 2F while the character you play is barred from the spires (spireState).
    isActive() {
        const { game } = this;
        const gs = game.gameState;
        return game.currentFloor?.id === SENTRY_FLOOR && !!gs && barredFromSpires(gs, gs.currentCharacter);
    }

    // Called when the player picks an option in the conversation menu (DialogueManager.selectMenuOption). Alexis,
    // played, talking to Opal once her part is done sends the sentries away for good (saved as
    // `alexisMetOpalAfterQuest`) and completes her quest's last step (opal_5). Returns true when this talk set the flag.
    noteTalk(speakerId, npcId) {
        const { game } = this;
        const gs = game.gameState;
        if (speakerId !== 'alexis' || npcId !== 'opal' || !gs || gs.alexisMetOpalAfterQuest || !gs.opalPartDone()) return false;
        gs.alexisMetOpalAfterQuest = true;
        // Completes her quest's last step (opal_5, Alexis talks to Opal), which lets her be played again.
        game.questLogic?.autoCompleteHistoricalActions('opal');
        gs.save();
        const p = game.player;
        if (p) game.showFloatingText?.(p.x, p.y - 40, 'The spire guards stand down', '#c8a070');
        return true;
    }

    update() {
        const { game } = this;
        if (!game.agents) return;
        const active = this.isActive();
        SENTRY_POSTS.forEach((_, i) => {
            let sentry = this.sentries[i];
            // Gone from the list (a reset or a reload of the world) counts as removed.
            if (sentry && !game.agents.includes(sentry)) sentry = this.sentries[i] = null;
            if (sentry && (!active || sentry.defeated)) {
                this.remove(sentry);
                // A win leaves a gap that a new sentry fills from off the map; leaving the floor does not.
                this.beaten[i] = active && sentry.defeated;
                sentry = null;
            }
            if (!active) {
                this.beaten[i] = false;
                return;
            }
            if (!sentry) sentry = this.spawn(i);
            if (sentry?.arriving) this.walkIn(sentry);
        });
    }

    remove(sentry) {
        const list = this.game.agents;
        const at = list ? list.indexOf(sentry) : -1;
        if (at >= 0) list.splice(at, 1);
        this.sentries[sentry.sentryIndex] = null;
    }

    // World pixel position of a floor-local tile of base2.
    worldPoint(tile) {
        const floor = this.game.rooms.find(f => f.id === SENTRY_FLOOR);
        const t = this.game.tileSize;
        return [(floor.x + tile[0]) * t, (floor.y + tile[1]) * t];
    }

    spawn(index) {
        const { game } = this;
        const post = SENTRY_POSTS[index];
        const [px, py] = this.worldPoint(post.stair);
        const arriving = this.beaten[index];
        // The first sentry of a visit appears on its stair, unless the player already overlaps it (she waits).
        if (!arriving && this.playerOverlaps(px, py)) return null;
        const [sx, sy] = arriving ? this.worldPoint(post.from) : [px, py];
        const sentry = {
            type: 'derseGuard',
            floor: SENTRY_FLOOR,
            direction: post.dir,
            detectionRange: 0,
            x: sx,
            y: sy,
            spawnX: px,
            spawnY: py,
            patrolPath: [],
            patrolIndex: 0,
            speed: SENTRY_SPEED,
            animationFrame: 0,
            animationTimer: 0,
            alerted: false,
            chasing: false,
            defeated: false,
            transient: true,
            sentry: true,
            sentryIndex: index,
            arriving,
        };
        this.beaten[index] = false;
        game.agents.push(sentry);
        this.sentries[index] = sentry;
        return sentry;
    }

    // One tick of a replacement's walk in from off the map onto its stair, then it stands there.
    walkIn(sentry) {
        const [px, py] = this.worldPoint(SENTRY_POSTS[sentry.sentryIndex].stair);
        const dx = px - sentry.x;
        const dy = py - sentry.y;
        const distance = Math.hypot(dx, dy);
        if (distance <= sentry.speed) {
            sentry.x = px;
            sentry.y = py;
            sentry.arriving = false;
            sentry.animationFrame = 0;
            sentry.direction = SENTRY_POSTS[sentry.sentryIndex].dir;
            return;
        }
        sentry.x += dx / distance * sentry.speed;
        sentry.y += dy / distance * sentry.speed;
        sentry.animationTimer = (sentry.animationTimer || 0) + 1;
        if (sentry.animationTimer > 6) {
            sentry.animationFrame = ((sentry.animationFrame || 0) + 1) % 4;
            sentry.animationTimer = 0;
        }
    }

    playerOverlaps(x, y) {
        const { player, tileSize: t } = this.game;
        return player.x < x + t && player.x + player.width > x && player.y < y + t && player.y + player.height > y;
    }

    // World pixel corners of the stairs whose replacement has not arrived yet: the player can't get there first
    // (MapInteractions.isBlocked treats each as a solid tile).
    reservedStairs() {
        return this.sentries.filter(s => s?.arriving).map(s => this.worldPoint(SENTRY_POSTS[s.sentryIndex].stair));
    }

    // True when the box overlaps a reserved stair (see reservedStairs).
    reserves(x, y, w, h) {
        const t = this.game.tileSize;
        return this.reservedStairs().some(([px, py]) => x < px + t && x + w > px && y < py + t && y + h > py);
    }
}

// Sentries and walkers share the stairs, so neither blocks the other. `a` and `b` are agents (or probes such as
// { walkerIndex }). Used by MapInteractions.checkCollision.
export function sentryAndWalker(a, b) {
    if (!a || !b) return false;
    return (a.sentry && b.walkerIndex !== undefined) || (b.sentry && a.walkerIndex !== undefined);
}
