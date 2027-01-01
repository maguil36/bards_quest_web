// runner.mjs: the Node side of the switch suites. makeRunner runs one named test and records it; collectorRecord turns the
// page errors of a session into one failing record; holdKey holds a key down for a while.

// Runs one test: fn gets the record and may push problems; a throw is one more problem. Every record goes to out and onTest.
export function makeRunner(out, onTest) {
    return async (name, fn) => {
        const rec = { name, ok: true, ms: 0, problems: [] };
        const t0 = Date.now();
        try { await fn(rec); } catch (e) { rec.problems.push(String(e.message || e).split('\n')[0]); }
        rec.ok = rec.problems.length === 0;
        rec.ms = Date.now() - t0;
        out.push(rec);
        onTest(rec);
        return rec;
    };
}

// One failing record for the page errors, CSP violations and console errors a session caught, or null when there are none.
export function collectorRecord(s) {
    const problems = [
        ...s.pageErrors.map((e) => `page error: ${e}`),
        ...s.csp.map((e) => `CSP: ${e}`),
        ...s.consoleErrors.map((e) => `console error: ${e}`)
    ];
    const uniq = [...new Set(problems)];
    return uniq.length ? { name: 'page-errors', ok: false, ms: 0, problems: uniq.slice(0, 12) } : null;
}

// Holds key down for ms on the page, then lets it go.
export async function holdKey(page, key, ms) {
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
}
