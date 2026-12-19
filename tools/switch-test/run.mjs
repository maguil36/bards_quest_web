#!/usr/bin/env node
// run.mjs: Switch auto-test runner (npm run test:switch -- <suite> [flags]); see docs/game-switch-debug.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startDevServer } from './lib/server.mjs';
import { launch } from './lib/pw.mjs';
import { SUITES, ALL } from './lib/suites.mjs';
import { ensureDir } from './lib/session.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function parseArgs(argv) {
    const args = { suites: [], shots: false };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--shots') args.shots = true;
        else if (a === '--headed') args.headed = true;
        else if (a === '--char') args.char = argv[++i];
        else if (a === '--url') args.url = argv[++i].replace(/\/$/, '');
        else if (a === '--chrome') args.chrome = argv[++i];
        else if (a === '--help' || a === '-h') args.help = true;
        else if (a.startsWith('--')) throw new Error(`unknown flag ${a}`);
        else args.suites.push(a);
    }
    if (!args.suites.length) args.suites = ['all'];
    args.suites = args.suites.flatMap((s) => (s === 'all' ? ALL : [s]));
    for (const s of args.suites) if (!SUITES[s]) throw new Error(`unknown suite '${s}' (${[...Object.keys(SUITES), 'all'].join(', ')})`);
    return args;
}

const fmtMs = (ms) => (ms >= 10000 ? `${(ms / 1000).toFixed(0)}s` : `${(ms / 1000).toFixed(1)}s`);

async function main() {
    const args = parseArgs(process.argv.slice(2));
    if (args.help) {
        console.log('npm run test:switch -- <suite...> [--char opal] [--shots] [--url URL] [--chrome PATH] [--headed]\nsuites: ' + [...Object.keys(SUITES), 'all'].join(', '));
        return 0;
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const outDir = ensureDir(path.join(root, 'tools/switch-test/out', stamp));
    const needsBrowser = args.suites.some((s) => s !== 'map' && s !== 'modus');
    let server = null, browser = null;
    const ctx = { root, args, outDir, base: args.url, browser: null, sessions: [], artifacts: [] };
    const report = { startedAt: new Date().toISOString(), args, suites: {} };
    let failed = 0, total = 0;
    try {
        if (needsBrowser) {
            browser = await launch(args.chrome, args.headed);
            ctx.browser = browser;
            if (!ctx.base) { server = await startDevServer(root); ctx.base = server.url; }
        }
        for (const name of args.suites) {
            const t0 = Date.now();
            console.log(`\n== ${name}${args.char ? ` (${args.char})` : ''}`);
            const emit = (r) => {
                total++;
                if (!r.ok) failed++;
                const tag = r.ok ? 'ok  ' : 'FAIL';
                console.log(`${tag} ${r.name.padEnd(46)} ${fmtMs(r.ms).padStart(6)}${r.ok && r.note ? `  ${r.note}` : ''}`);
                if (!r.ok) for (const p of r.problems.slice(0, 6)) console.log(`       - ${p}`);
                if (!r.ok && r.screenshot) console.log(`       screenshot: ${r.screenshot}`);
            };
            const results = await SUITES[name](ctx, emit);
            const bad = results.filter((r) => !r.ok).length;
            report.suites[name] = { ms: Date.now() - t0, tests: results.length, failed: bad, results };
            console.log(`-- ${name}: ${results.length - bad}/${results.length} passed in ${fmtMs(Date.now() - t0)}`);
        }
        const missing = new Set(), consoleErrors = new Set();
        for (const s of ctx.sessions) { s.missing.forEach((m) => missing.add(m)); s.consoleErrors.forEach((m) => consoleErrors.add(m)); }
        report.missingAssets = [...missing].sort();
        if (missing.size) console.log(`\nMissing assets seen (${missing.size}, ignored): ${[...missing].sort().slice(0, 8).join(', ')}${missing.size > 8 ? ', ...' : ''}`);
        report.artifacts = ctx.artifacts;
        if (ctx.artifacts.length) console.log(`\nContact sheets: ${ctx.artifacts.map((f) => path.relative(root, path.join(outDir, f))).join(', ')}`);
    } finally {
        fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1));
        for (const s of ctx.sessions) await s.close();
        if (browser) await browser.close().catch(() => {});
        if (server) server.stop();
    }
    console.log(`\n${total - failed}/${total} passed, ${failed} failed. Report: ${path.relative(root, path.join(outDir, 'report.json'))}`);
    return failed ? 1 : 0;
}

main().then((code) => process.exit(code), (e) => { console.error(`\nError: ${e.message}`); process.exit(2); });
