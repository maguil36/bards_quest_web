// pw.mjs: finds playwright-core and a system Chrome, with a clear message when either is missing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const FALLBACK_PW = path.join(os.homedir(), '.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core');
const DEFAULT_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export async function loadPlaywright() {
    try { return (await import('playwright-core')).chromium ? await import('playwright-core') : null; } catch (_) { /* try the fallback */ }
    try {
        const mod = await import(pathToFileURL(path.join(process.env.PLAYWRIGHT_CORE || FALLBACK_PW, 'index.mjs')).href);
        return mod.default?.chromium ? mod.default : mod;
    } catch (_) { return null; }
}

export function findChrome(flag) {
    const candidates = [flag, process.env.CHROME_PATH, DEFAULT_CHROME].filter(Boolean);
    return candidates.find((p) => fs.existsSync(p)) || null;
}

export async function launch(chromeFlag, headed) {
    const pw = await loadPlaywright();
    if (!pw) {
        throw new Error('playwright-core not found. Install it (npm i -D playwright-core) or set PLAYWRIGHT_CORE to its folder (tried "playwright-core" and ' + FALLBACK_PW + ').');
    }
    const executablePath = findChrome(chromeFlag);
    if (!executablePath) throw new Error(`Chrome not found. Install Google Chrome or pass --chrome <path> (or set CHROME_PATH). Looked for ${DEFAULT_CHROME}.`);
    return pw.chromium.launch({ executablePath, headless: !headed, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
}
