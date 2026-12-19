// mapRendererMechanics.js: drawings for the mechanics added to the map: fixed bars, rocks on plates, solid gates,
// shutters, and the gap kinds (fragile, deep, frame). A classic script loaded after mapRenderer.js and mixed into
// GameRenderer.prototype (like mapRendererHud.js); drawObstacles and drawFillableChasms call these first and skip their own drawing when they return true.
// Docs: docs/game-switch-map-renderer.md.
const rendererMechanicsMethods = {
    // Obstacles of the new kinds. Returns true when it drew one.
    drawMechanicObstacle(ctx, o, x, y) {
        const t = this.tileSize;
        const rect = (color, dx, dy, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };
        if (o.type === 'bars') {
            // Fixed bars: a row of iron bars between two rails. You see through them, you can't walk through.
            rect('#5d5a6c', 0, 2, t, 3);
            rect('#5d5a6c', 0, t - 5, t, 3);
            for (let i = 3; i < t - 2; i += 7) rect('#b8b3cc', i, 5, 3, t - 10);
            return true;
        }
        if (o.type === 'rock') {
            // A rock on a plate: the plate under a heap of rubble. Its signal is on while the rock is whole.
            rect('#1b1426', 2, 2, t - 4, t - 4);
            rect('#4d4262', 4, 4, t - 8, t - 8);
            rect('#2a1448', 5, 16, 22, 11);
            rect('#9a86b8', 7, 18, 9, 7);
            rect('#7d689c', 17, 17, 8, 8);
            rect('#b3a0cf', 11, 9, 9, 8);
            return true;
        }
        if (o.type === 'gate' && o.solid) {
            // Solid gate: a steel panel that blocks sight while shut. Open, it is only a faint outline.
            if (o.open) {
                rect('rgba(10, 4, 20, 0.35)', 0, 0, t, t);
                rect('#3b3550', 0, 0, t, 1);
                rect('#3b3550', 0, t - 1, t, 1);
                return true;
            }
            rect('#3b3550', 0, 0, t, t);
            rect('#5b5170', 2, 2, t - 4, t - 4);
            rect('#2b2639', 2, t / 2 - 1, t - 4, 2);
            for (const [rx, ry] of [[5, 5], [t - 7, 5], [5, t - 7], [t - 7, t - 7]]) rect('#9a94b0', rx, ry, 2, 2);
            return true;
        }
        if (o.type === 'gate' && o.shutter) {
            // Shutter: a window frame. Open, the glass lets sight through (still a wall to walk into). Shut, a dark board.
            if (o.open) {
                rect('#7fb6d9', 4, 4, t - 8, t - 8);
                ctx.globalAlpha = 0.35;
                rect('#ffffff', 6, 6, 6, t - 12);
                ctx.globalAlpha = 1;
                rect('#6b4a2a', 2, 2, t - 4, 2);
                rect('#6b4a2a', 2, t - 4, t - 4, 2);
                rect('#6b4a2a', 2, 2, 2, t - 4);
                rect('#6b4a2a', t - 4, 2, 2, t - 4);
                return true;
            }
            rect('#6b4a2a', 0, 0, t, t);
            rect('#3d2a16', 4, 4, t - 8, t - 8);
            rect('#6b4a2a', t / 2 - 1, 4, 2, t - 8);
            return true;
        }
        return false;
    },

    // Gap kinds other than the plain gap (map/mapGaps.js). Returns true when it drew one.
    drawGapVariant(ctx, c, x, y) {
        const t = this.tileSize;
        const rect = (color, dx, dy, w, h) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };
        if (c.kind === 'fragile') {
            if (c.filled) {
                // A filled bridge that will fall: planks with cracks.
                rect('#8a6a3a', 0, 0, t, t);
                for (let i = 7; i < t; i += 8) rect('#5a4222', 0, i, t, 2);
                rect('#2a1a0a', 14, 0, 2, 10);
                rect('#2a1a0a', 17, 12, 2, 12);
            } else {
                rect('#0b0214', 0, 0, t, t);
                rect('#8a6a3a', 2, 2, t - 4, 2);
                rect('#8a6a3a', 2, t - 4, t - 4, 2);
                rect('#8a6a3a', 14, 6, 2, 8);
                rect('#8a6a3a', 17, 16, 2, 10);
            }
            return true;
        }
        if (c.kind === 'deep') {
            if (c.filled) return false;
            // A deep gap: the same pit with a double rim (it costs 100 Build grist to fill).
            rect('#020008', 0, 0, t, t);
            ctx.strokeStyle = 'rgba(216, 82, 33, 0.6)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 2, y + 2, t - 4, t - 4);
            ctx.strokeRect(x + 6, y + 6, t - 12, t - 12);
            return true;
        }
        if (c.kind === 'frame') {
            if (c.filled) return false;
            // A raised frame: a bare pit between two orange rails.
            rect('#0b0214', 0, 0, t, t);
            rect('#d9a441', 0, 0, t, 3);
            rect('#d9a441', 0, t - 3, t, 3);
            return true;
        }
        return false;
    },
};

Object.assign(GameRenderer.prototype, rendererMechanicsMethods);
