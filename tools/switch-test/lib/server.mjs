// server.mjs: starts `astro dev` on a free port and always stops it (also on Ctrl-C and crashes).
import { spawn } from 'node:child_process';
import net from 'node:net';

const stops = new Set();
let hooked = false;

function hook() {
    if (hooked) return;
    hooked = true;
    const stopAll = () => { for (const stop of [...stops]) stop(); };
    process.on('exit', stopAll);
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { stopAll(); process.exit(130); });
    process.on('uncaughtException', (e) => { stopAll(); console.error(e); process.exit(1); });
}

function freePort() {
    return new Promise((resolve, reject) => {
        const srv = net.createServer();
        srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
        srv.on('error', reject);
    });
}

export async function startDevServer(root, { timeoutMs = 90000 } = {}) {
    hook();
    const port = await freePort();
    const child = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'dev', '--host', '127.0.0.1', '--port', String(port)], {
        cwd: root, stdio: ['ignore', 'pipe', 'pipe'], detached: true,
        env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', FORCE_COLOR: '0' }
    });
    let log = '';
    child.stdout.on('data', (d) => { log += d; });
    child.stderr.on('data', (d) => { log += d; });
    let exited = false;
    child.on('exit', () => { exited = true; });
    const stop = () => {
        stops.delete(stop);
        if (exited) return;
        try { process.kill(-child.pid, 'SIGTERM'); } catch (_) { try { child.kill('SIGTERM'); } catch (__) { /* gone */ } }
    };
    stops.add(stop);

    const url = `http://127.0.0.1:${port}`;
    const start = Date.now();
    for (;;) {
        if (exited) { stop(); throw new Error(`astro dev exited early:\n${log.slice(-800)}`); }
        try {
            const res = await fetch(`${url}/games/switch/index.html`);
            if (res.ok) break;
        } catch (_) { /* not up yet */ }
        if (Date.now() - start > timeoutMs) { stop(); throw new Error(`astro dev did not come up in ${timeoutMs / 1000}s:\n${log.slice(-800)}`); }
        await new Promise((r) => setTimeout(r, 300));
    }
    return { url, stop };
}
