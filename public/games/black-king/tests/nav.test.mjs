// nav.test.mjs: the arrow keys' pick of the next target (shared/nav.js nearest).
import { test, eq } from './kit.mjs';
import { nearest } from '../../shared/nav.js';

// A 3 x 3 grid of 80 x 40 targets, 100 px apart across and 50 down; index = row * 3 + column.
const grid = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) grid.push({ x: c * 100, y: r * 50, w: 80, h: 40 });

test('nearest in a grid: the neighbour in each direction', () => {
  eq(nearest(grid[4], grid, { x: 1, y: 0 }), 5, 'right');
  eq(nearest(grid[4], grid, { x: -1, y: 0 }), 3, 'left');
  eq(nearest(grid[4], grid, { x: 0, y: 1 }), 7, 'down');
  eq(nearest(grid[4], grid, { x: 0, y: -1 }), 1, 'up');
});

test('nearest at an edge is -1', () => {
  eq(nearest(grid[2], grid, { x: 1, y: 0 }), -1, 'right of the last column');
  eq(nearest(grid[0], grid, { x: 0, y: -1 }), -1, 'up from the first row');
});

test('nearest from a wide button leads to the row under it, not past it to the next wide one', () => {
  const rects = [{ x: 0, y: 0, w: 388, h: 30 }, { x: 0, y: 60, w: 190, h: 26 }, { x: 198, y: 60, w: 190, h: 26 }, { x: 0, y: 130, w: 338, h: 16 }];
  eq(nearest(rects[0], rects, { x: 0, y: 1 }), 1, 'down: the first of the row');
  eq(nearest(rects[1], rects, { x: 0, y: 1 }), 3, 'down again: the slider');
  eq(nearest(rects[1], rects, { x: 1, y: 0 }), 2, 'right: the other one');
  eq(nearest(rects[2], rects, { x: 1, y: 0 }), -1, 'right at the end of the row: stays');
  eq(nearest(rects[0], rects, { x: 1, y: 0 }), -1, 'right from a wide one alone in its row: stays');
});

test('nearest prefers the straight one over a closer diagonal', () => {
  eq(nearest(grid[0], grid, { x: 0, y: 1 }), 3, 'straight below');
  const rects = [{ x: 0, y: 0, w: 80, h: 40 }, { x: 100, y: 50, w: 80, h: 40 }, { x: 0, y: 200, w: 80, h: 40 }];
  eq(nearest(rects[0], rects, { x: 0, y: 1 }), 2, 'the straight one far below beats the near diagonal');
});
