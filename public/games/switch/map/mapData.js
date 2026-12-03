// The Derse towers. Each room is a tower floor on a grid, joined by walled bridges
// over the void. Edit the ASCII to change a room, then run `node map/checkMap.mjs`.
//
// Each room's interior is 15 x 11. Doorways are columns 6-8 (north/south)
// and rows 4-6 (east/west).
//
//   .  floor              #  wall / pillar       ~  open void
//   o  gap (Isabela fills)                        B  boulder (Opal pushes)
//   R  rubble (Alexis smashes)                    V  dead growth (Chloe revives)
//   G  sealed gate         T  target (Nicholas shoots it to open the room's gates)
//   C  chest   E  guard    S  sign                (listed per room, in reading order)

export const TILE = { FLOOR: 0, WALL: 1, VOID: 2 };
export const MAP_VERSION = 2;

const ROOM_W = 17;
const ROOM_H = 13;
const PITCH_X = 21;
const PITCH_Y = 17;
const MARGIN = 6;

const ROOMS = [
    { id: 'dreamHall', name: 'Dreamer\'s Hall', at: [2, 4], rows: [
        '...............',
        '.#...........#.',
        '...............',
        '...............',
        '...............',
        '...............',
        '...............',
        '...............',
        '.S.............',
        '.#...........#.',
        '...............'],
      signs: ['Safe floor. Talk to your team here with SPACE. No guards climb this high.'] },

    { id: 'tutorial', name: 'Practice Floor', at: [2, 3], rows: [
        '...............',
        '.S..........S..',
        '...............',
        '####.....######',
        '.C.#.....#...E.',
        '...#.....#.....',
        '...B.....S.....',
        '...#.....#.....',
        '####.....####.#',
        '.S..........#C.',
        '............#..'],
      signs: [
        'Q shows quests, E shows stats. Walk into a doorway to move between floors.',
        'Guards only see straight ahead (red line). Stay out of it, or step in to fight.',
        'The guard post is optional. Winning counts toward Opal\'s quest.',
        'Opal: walk into a boulder to push it. Click open floor to teleport.'],
      chests: [{ item: 'puzzlePiece' }, { item: 'grist', amount: 20 }],
      guards: [{ type: 'derseGuard', dir: 'left', range: 3 }] },

    { id: 'concourse', name: 'Violet Concourse', at: [2, 2], rows: [
        '...............',
        '..##.......##..',
        '..##.......##..',
        '...............',
        '.....~~~~~.....',
        '.....~~~~~.....',
        '.....~~~~~.....',
        '...............',
        '..##.......##..',
        '..##...S...##..',
        '...............'],
      signs: ['West: the old galleries. East: the broken span. North: the royal watch.'] },

    { id: 'gallery', name: 'Boulder Gallery', at: [1, 2], rows: [
        '...............',
        '.####..........',
        '.#..B......E...',
        '.#C.#..........',
        '...............',
        '.....B...B.....',
        '...............',
        '.######B######.',
        '.#..S........#.',
        '.#.........C.#.',
        '.#############.'],
      signs: ['Some weights only a Space player can shift.'],
      chests: [{ item: 'shieldOfValor' }, { item: 'lost_pet' }],
      guards: [{ type: 'derseAgent', dir: 'left', range: 2 }] },

    { id: 'barracks', name: 'Collapsed Barracks', at: [0, 2], rows: [
        '...............',
        '.##..##..##....',
        '...............',
        '.S.............',
        'RRRRR..........',
        '....R.....E....',
        'C...R..........',
        '....R..........',
        'RRRRR..........',
        '...............',
        '.##..##..##....'],
      signs: ['A cracked barricade. Alexis could smash straight through it.'],
      chests: [{ item: 'heroicSword' }],
      guards: [{ type: 'hb', dir: 'right', range: 4 }] },

    { id: 'garden', name: 'Withered Terrace', at: [1, 1], rows: [
        '...............',
        '.VVV.......VVV.',
        '.VCV.......VCV.',
        '.VVV..~~~..VVV.',
        '......~~~......',
        '......~~~......',
        '..E.......S....',
        '...............',
        '.##.........##.',
        '...............',
        '...............'],
      signs: ['The royal garden has gone grey. A Life player could wake it.'],
      chests: [{ item: 'grist', amount: 20 }, { item: 'healingTool' }],
      guards: [{ type: 'derseAgent', dir: 'right', range: 4, patrolTo: 7 }] },

    { id: 'vault', name: 'Overgrown Vault', at: [0, 1], warded: true, rows: [
        '...............',
        '.#####.........',
        '.#...#.........',
        '.#.C.V.....E...',
        '.#...#.........',
        '.#####.........',
        '...............',
        '.........#####.',
        '.........R.C.#.',
        '.S.......#####.',
        '...............'],
      signs: ['Warded floor: no teleporting. Only Tyson has pockets deep enough for the vault.'],
      chests: [{ item: 'necessary_item', restrictedTo: ['tyson'] }, { item: 'grist', amount: 20 }],
      guards: [{ type: 'derseArchagent', dir: 'left', range: 5 }] },

    { id: 'span', name: 'Broken Span', at: [3, 2], rows: [
        '......ooo......',
        '......ooo......',
        '~~~~~~...~~~~~~',
        '~~~~~~...~~~~~~',
        '...~~~ooo~~~...',
        '......ooo......',
        '.S.~~~ooo~~~...',
        '~~~~~~...~~~~~~',
        '~~~~~~...~~~~~~',
        '~~~~~~~~~~~~~~~',
        '~~~~~~~~~~~~~~~'],
      signs: ['The bridge has fallen. Isabela can rebuild it with grist (click to make more).'] },

    { id: 'forge', name: 'Moonstone Forge', at: [4, 2], warded: true, rows: [
        '...............',
        '.##.........##.',
        '....ooooooo....',
        '....o.....o....',
        '....o.C.C.o....',
        '....o.....o....',
        '....ooooooo....',
        '...............',
        '.S.........E...',
        '.##.........##.',
        '...............'],
      signs: ['Warded floor. The anvil sits inside a ring of open air.'],
      chests: [{ item: 'zillian_zillium', restrictedTo: ['isabela'] }, { item: 'finalWeapon', restrictedTo: ['isabela'] }],
      guards: [{ type: 'cd', dir: 'left', range: 4 }] },

    { id: 'archive', name: 'Cipher Archive', at: [3, 1], rows: [
        '...............',
        '.##.##...##.##.',
        '.##.##...##.##.',
        '..C.........C..',
        '.##.##...##.##.',
        '.##.##...##.##.',
        '...............',
        '.##.##.S.##.##.',
        '.##.##...##.##.',
        '...............',
        '...............'],
      signs: ['Two sealed cases. Only Space or Mind can read the locks, and Austine reads them fastest.'],
      chests: [
        { item: 'opalMap', requiresPuzzle: true, restrictedTo: ['opal', 'austine'] },
        { item: 'austineMap', requiresPuzzle: true, restrictedTo: ['opal', 'austine'] }] },

    { id: 'range', name: 'Archer\'s Gallery', at: [4, 1], warded: true, rows: [
        '...............',
        '.S.............',
        '...............',
        '..~~~~~~~~~~~~~',
        '..~~~~~T~~~~~~~',
        '..~~~~~~~~~~~~~',
        '...............',
        '.........#GGG#.',
        '.........#...#.',
        '..E......#.C.#.',
        '.........#####.'],
      signs: ['Warded floor. Nicholas can put an arrow in that target: stand in line and press SPACE.'],
      chests: [{ item: 'guidebook', restrictedTo: ['nicholas'] }],
      guards: [{ type: 'derseArchagent', dir: 'right', range: 4, patrolTo: 6 }] },

    { id: 'watch', name: 'Royal Watch', at: [2, 1], rows: [
        '...............',
        '.##...###...##.',
        '.E.............',
        '...............',
        '##.##.....##.##',
        '...............',
        '##.##.....##.##',
        '...............',
        '.............E.',
        '.##...###...##.',
        '.......S.......'],
      signs: ['Two sentries sweep this floor. Cross between their passes.'],
      guards: [
        { type: 'derseAgent', dir: 'right', range: 4, patrolTo: 12 },
        { type: 'derseAgent', dir: 'left', range: 4, patrolTo: -12 }] },

    { id: 'antechamber', name: 'Black Antechamber', at: [2, 0], rows: [
        '...............',
        '.#..#.....#..#.',
        '...............',
        '.#..#..E..#..#.',
        '...............',
        '...............',
        '...............',
        '.#..#.....#..#.',
        '...............',
        '.#..#..S..#..#.',
        '...............'],
      signs: ['The Sovereign Slayer waits ahead. A lost fight restarts the game.'],
      guards: [{ type: 'ss', dir: 'down', range: 3 }] },

    { id: 'study', name: 'Queen\'s Study', at: [3, 0], warded: true, rows: [
        '...............',
        '.##.........##.',
        '.........ooooo.',
        '.........o...o.',
        '.........R.C.o.',
        '.........o...o.',
        '.........ooooo.',
        '...............',
        '.S....E........',
        '.##.........##.',
        '...............'],
      signs: ['Warded floor. The Queen\'s papers are for Austine\'s eyes.'],
      chests: [{ item: 'queen_map', restrictedTo: ['austine'] }],
      guards: [{ type: 'dd', dir: 'right', range: 4 }] },

    { id: 'skia', name: 'Skia Observatory', at: [1, 0], rows: [
        '...............',
        '....#.....#....',
        '..#.........#..',
        '.....~~~~~.....',
        '....~~~~~~~....',
        '..#.~~~~~~~....',
        '....~~~~~~~....',
        '.....~~~~~.....',
        '..#....S....#..',
        '....#.....#....',
        '...............'],
      signs: ['From here you can see Skaia. Someone who keeps time should come back one day.'] },
];

const CONNECTIONS = [
    ['dreamHall', 'tutorial'], ['tutorial', 'concourse'],
    ['concourse', 'gallery'], ['gallery', 'barracks'], ['gallery', 'garden'], ['garden', 'vault'],
    ['concourse', 'span'], ['span', 'forge'], ['span', 'archive'], ['archive', 'range'],
    ['concourse', 'watch'], ['watch', 'antechamber'], ['antechamber', 'study'], ['antechamber', 'skia'],
];

const originOf = (room) => ({ x: MARGIN + room.at[0] * PITCH_X, y: MARGIN + room.at[1] * PITCH_Y });

export function buildMap(rows, cols) {
    const tiles = Array.from({ length: rows }, () => new Array(cols).fill(TILE.VOID));
    const world = { tiles, rooms: [], chests: [], agents: [], obstacles: [], boulders: [], chasms: [], signs: [] };
    const byId = {};

    for (const room of ROOMS) {
        const { x: ox, y: oy } = originOf(room);
        byId[room.id] = room;
        world.rooms.push({ id: room.id, name: room.name, warded: !!room.warded, x: ox, y: oy, width: ROOM_W, height: ROOM_H });

        for (let y = 0; y < ROOM_H; y++) {
            for (let x = 0; x < ROOM_W; x++) {
                const edge = x === 0 || y === 0 || x === ROOM_W - 1 || y === ROOM_H - 1;
                tiles[oy + y][ox + x] = edge ? TILE.WALL : TILE.FLOOR;
            }
        }

        let chest = 0, guard = 0, sign = 0;
        room.rows.forEach((line, row) => {
            [...line].forEach((mark, col) => {
                const x = ox + 1 + col;
                const y = oy + 1 + row;
                if (mark === '#') tiles[y][x] = TILE.WALL;
                else if (mark === '~') tiles[y][x] = TILE.VOID;
                else if (mark === 'o') world.chasms.push({ x, y, filled: false });
                else if (mark === 'B') world.boulders.push({ x, y });
                else if (mark === 'R') world.obstacles.push({ x, y, type: 'rubble', broken: false });
                else if (mark === 'V') world.obstacles.push({ x, y, type: 'growth', broken: false });
                else if (mark === 'G') world.obstacles.push({ x, y, type: 'gate', room: room.id, broken: false });
                else if (mark === 'T') world.obstacles.push({ x, y, type: 'target', room: room.id, broken: false });
                else if (mark === 'S') world.signs.push({ x, y, text: room.signs[sign++] });
                else if (mark === 'C') world.chests.push({ x, y, opened: false, ...room.chests[chest++] });
                else if (mark === 'E') {
                    const g = room.guards[guard++];
                    world.agents.push({
                        x, y, type: g.type, direction: g.dir, detectionRange: g.range,
                        patrolPath: g.patrolTo ? [[x, y], [x + g.patrolTo, y]] : [[x, y]],
                        patrolIndex: 0, patrolReverse: false, speed: 1, animationFrame: 0, animationTimer: 0
                    });
                }
            });
        });
    }

    for (const [a, b] of CONNECTIONS) carveBridge(tiles, originOf(byId[a]), originOf(byId[b]));
    return world;
}

// A three-wide walkway with a parapet on each side, from one doorway to the other.
function carveBridge(tiles, a, b) {
    const horizontal = a.y === b.y;
    const [from, to] = (horizontal ? a.x < b.x : a.y < b.y) ? [a, b] : [b, a];
    const length = horizontal ? to.x - (from.x + ROOM_W) + 2 : to.y - (from.y + ROOM_H) + 2;

    for (let i = 0; i < length; i++) {
        for (let side = -2; side <= 2; side++) {
            const x = horizontal ? from.x + ROOM_W - 1 + i : from.x + 8 + side;
            const y = horizontal ? from.y + 6 + side : from.y + ROOM_H - 1 + i;
            if (Math.abs(side) <= 1) tiles[y][x] = TILE.FLOOR;
            else if (tiles[y][x] === TILE.VOID) tiles[y][x] = TILE.WALL;
        }
    }
}

// Where each character waits in Dreamer's Hall, in tiles.
const hall = originOf(ROOMS[0]);
export const SPAWNS = Object.fromEntries(Object.entries({
    opal: [8, 7], austine: [5, 3], alexis: [11, 3], tyson: [3, 6],
    chloe: [13, 6], isabela: [5, 9], nicholas: [11, 9], victor: [8, 10]
}).map(([id, [x, y]]) => [id, { x: (hall.x + x) * 32, y: (hall.y + y) * 32 }]));

// The lost pet hides beside its chest in the Boulder Gallery.
const gallery = originOf(ROOMS.find(r => r.id === 'gallery'));
SPAWNS.pet = { x: (gallery.x + 9) * 32, y: (gallery.y + 10) * 32 };
