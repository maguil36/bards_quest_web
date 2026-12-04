// sheet.mjs: builds one contact sheet PNG per character from the captured frames, compositing on a canvas in a blank browser page.

// rows: [{ label, frames: [{ png: Buffer, ms }] }]. Returns a PNG Buffer.
export async function buildSheet(context, title, rows, cellW = 300) {
    const page = await context.newPage();
    try {
        const payload = rows.map((r) => ({ label: r.label, frames: r.frames.map((f) => ({ b64: f.png.toString('base64'), ms: f.ms })) }));
        const dataUrl = await page.evaluate(async ({ title, payload, cellW }) => {
            const load = (b64) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = `data:image/png;base64,${b64}`; });
            const imgs = payload.map((r) => r.frames.map((f) => load(f.b64)));
            const loaded = await Promise.all(imgs.map((row) => Promise.all(row)));
            const first = loaded.flat()[0];
            const cellH = Math.round(cellW * (first ? first.height / first.width : 0.7));
            const cols = Math.max(...payload.map((r) => r.frames.length), 1);
            const gap = 4, head = 26, lab = 16;
            const canvas = document.createElement('canvas');
            canvas.width = cols * (cellW + gap) + gap;
            canvas.height = head + payload.length * (cellH + lab + gap) + gap;
            const g = canvas.getContext('2d');
            g.fillStyle = '#0b0914'; g.fillRect(0, 0, canvas.width, canvas.height);
            g.font = 'bold 14px monospace'; g.fillStyle = '#e8b64c'; g.textBaseline = 'middle';
            g.fillText(title, gap + 2, head / 2);
            payload.forEach((row, ri) => {
                const y = head + ri * (cellH + lab + gap);
                g.font = '11px monospace'; g.fillStyle = '#f2ecff';
                g.fillText(row.label, gap + 2, y + lab / 2);
                row.frames.forEach((f, ci) => {
                    const x = gap + ci * (cellW + gap);
                    g.drawImage(loaded[ri][ci], x, y + lab, cellW, cellH);
                    g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(x, y + lab, 62, 13);
                    g.font = '10px monospace'; g.fillStyle = '#6bd68a'; g.fillText(`t=${f.ms}ms`, x + 3, y + lab + 7);
                });
            });
            return canvas.toDataURL('image/png');
        }, { title, payload, cellW });
        return Buffer.from(dataUrl.split(',')[1], 'base64');
    } finally { await page.close(); }
}
