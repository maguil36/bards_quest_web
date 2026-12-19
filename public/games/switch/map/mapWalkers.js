// The two stair walkers on 2F. While Opal's quest is open, a Derse guard comes down each tower stair,
// walks the length of the floor and leaves by the other stair. Walkers are normal guard objects
// (they use mapAI's movement, detection and chase) with `transient: true`, so they are never saved.
// They exist only while the player is on 2F. A closed gate turns them round toward the stair they
// came from; they leave there and a new one comes after RESPAWN_MS.
// Routes are floor-local tile coords, checked by checkMap.mjs.

export const WALKER_FLOOR = 'base2';
export const WALKER_RESPAWN_MS = 15000;
export const WALKER_ROUTES = [
    // West Spire stair (0,15) down, east along row 14, to the East Spire stair (63,15).
    { route: [[0, 15], [1, 15], [1, 14], [62, 14], [62, 15], [63, 15]], dir: 'right' },
    // East Spire stair (63,15) down, west along row 14, to the West Spire stair (0,15).
    { route: [[63, 15], [62, 15], [62, 14], [1, 14], [1, 15], [0, 15]], dir: 'left' },
];

export class MapWalkers {
    constructor(game) {
        this.game = game;
        this.walkers = [];
        // Time left before each stair sends a walker again (ms, counted only while active).
        this.cooldown = WALKER_ROUTES.map(() => 0);
    }

    update(deltaTime) {
        const active = this.isActive();

        for (const walker of [...this.walkers]) {
            if (!active || walker.defeated || walker.walkDone) this.remove(walker);
            else this.turnAtClosedGate(walker);
        }
        if (!active) return;

        this.cooldown = this.cooldown.map(ms => Math.max(0, ms - deltaTime));
        WALKER_ROUTES.forEach((_, i) => {
            if (this.cooldown[i] > 0 || this.walkers.some(w => w.walkerIndex === i)) return;
            if (this.stairIsClear(i)) this.spawn(i);
        });
    }

    isActive() {
        const { game } = this;
        return game.currentFloor?.id === WALKER_FLOOR && !game.gameState?.opalPartDone();
    }

    // Takes a walker off the floor. Beaten or gone walkers start their stair's cooldown.
    remove(walker) {
        const list = this.game.agents;
        const at = list ? list.indexOf(walker) : -1;
        if (at >= 0) list.splice(at, 1);
        this.walkers = this.walkers.filter(w => w !== walker);
        this.cooldown[walker.walkerIndex] = WALKER_RESPAWN_MS;
    }

    // Nothing on the stair or the first step beside it (the player, a party member or a guard).
    stairIsClear(index) {
        const { game } = this;
        const t = game.tileSize;
        const [start, next] = this.worldRoute(index);
        // The probe makes checkCollision ignore the spire sentries, who stand on these stairs (map/mapSentries.js).
        const probe = { walkerIndex: index };
        return !game.checkCollision(start[0] * t, start[1] * t, t, t, probe) &&
            !game.checkCollision(next[0] * t, next[1] * t, t, t, probe);
    }

    spawn(index) {
        const { game } = this;
        const t = game.tileSize;
        const patrolPath = this.worldRoute(index);
        const [sx, sy] = patrolPath[0];
        const walker = {
            type: 'derseGuard',
            floor: WALKER_FLOOR,
            direction: WALKER_ROUTES[index].dir,
            detectionRange: 3,
            x: sx * t,
            y: sy * t,
            spawnX: sx * t,
            spawnY: sy * t,
            patrolPath,
            patrolIndex: 0,
            patrolReverse: false,
            patrolMode: 'walk',
            speed: 1,
            animationFrame: 0,
            animationTimer: 0,
            alerted: false,
            chasing: false,
            defeated: false,
            transient: true,
            walkerIndex: index,
        };
        game.agents.push(walker);
        this.walkers.push(walker);
        return walker;
    }

    // Route in world tile coords (mapAI multiplies by the tile size).
    worldRoute(index) {
        const floor = this.game.rooms.find(f => f.id === WALKER_FLOOR);
        return WALKER_ROUTES[index].route.map(([x, y]) => [floor.x + x, floor.y + y]);
    }

    // A walker stops one tile short of a closed gate and turns back along its route.
    turnAtClosedGate(walker) {
        if (walker.patrolReverse) return;
        const target = walker.patrolPath[walker.patrolIndex];
        if (!target) return;
        const t = this.game.tileSize;
        const dx = Math.sign(target[0] * t - walker.x);
        const dy = Math.sign(target[1] * t - walker.y);
        let nx = Math.floor(walker.x / t);
        let ny = Math.floor(walker.y / t);
        if (dx > 0) nx = Math.floor((walker.x + t) / t);
        else if (dx < 0) nx = Math.floor((walker.x - 1) / t);
        else if (dy > 0) ny = Math.floor((walker.y + t) / t);
        else if (dy < 0) ny = Math.floor((walker.y - 1) / t);
        else return;

        const closed = this.game.obstacles.some(o =>
            o.type === 'gate' && !o.broken && o.open !== true && o.x === nx * t && o.y === ny * t);
        if (closed) {
            walker.patrolReverse = true;
            walker.patrolIndex -= 1;
        }
    }
}
