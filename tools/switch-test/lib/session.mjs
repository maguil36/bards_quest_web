// session.mjs: one browser context and page for the game, with the site CSP applied and errors, CSP violations and missing assets collected.
import fs from 'node:fs';
import path from 'node:path';

export const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'";

export class Session {
    constructor(browser, base, outDir) {
        this.browser = browser;
        this.base = base;
        this.outDir = outDir;
        this.consoleErrors = [];
        this.pageErrors = [];
        this.csp = [];
        this.missing = new Set();
    }

    async open() {
        this.context = await this.browser.newContext({ viewport: { width: 1000, height: 760 }, deviceScaleFactor: 1 });
        await this.context.route('**/games/switch/**', async (route) => {
            const req = route.request();
            if (req.resourceType() !== 'document') return route.continue();
            const res = await route.fetch();
            await route.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } });
        });
        this.context.on('page', (p) => this.watch(p));
        this.page = await this.context.newPage();
        return this;
    }

    watch(page) {
        page.on('console', (m) => {
            if (m.type() !== 'error') return;
            const text = m.text();
            if (/Content Security Policy|Refused to/i.test(text)) this.csp.push(text.slice(0, 200));
            else if (!/Failed to load resource/.test(text)) this.consoleErrors.push(text.slice(0, 300));
        });
        page.on('pageerror', (e) => this.pageErrors.push(String(e.message || e).slice(0, 300)));
        page.on('response', (r) => { if (r.status() >= 400) this.missing.add(`${r.status()} ${new URL(r.url()).pathname}`); });
    }

    // Loads the game with debug mode on and waits until it is playable.
    async goto(query = '') {
        await this.page.goto(`${this.base}/games/switch/index.html?debug=1${query}`, { waitUntil: 'load' });
        await this.page.waitForFunction(() => window.SwitchDebug, null, { timeout: 30000 });
        await this.page.evaluate(() => window.SwitchDebug.ready);
        await this.page.evaluate(() => window.SwitchDebug.unlockAll());
        // A brand-new game opens the Settings panel (its controls list); Esc closes it so the suite starts in play.
        if (await this.page.evaluate(() => document.getElementById('settingsModal')?.style.display === 'block')) {
            await this.page.keyboard.press('Escape');
        }
    }

    async reload() {
        await this.page.reload({ waitUntil: 'load' });
        await this.page.waitForFunction(() => window.SwitchDebug, null, { timeout: 30000 });
        await this.page.evaluate(() => window.SwitchDebug.ready);
    }

    async screenshot(name) {
        const file = path.join(this.outDir, `${name.replace(/[^\w.-]+/g, '_')}.png`);
        try { await this.page.screenshot({ path: file }); return path.basename(file); } catch (_) { return null; }
    }

    async close() { try { await this.context?.close(); } catch (_) { /* already closed */ } }
}

export function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); return dir; }
