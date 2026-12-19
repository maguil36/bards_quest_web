// debugUtil.js: small async helpers shared by the debug modules (sleep, frame waits, polling).

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Resolves after n animation frames (uses the real rAF, so it works while debug time is frozen).
export function frames(n = 1) {
    return new Promise((resolve) => {
        const step = () => (--n <= 0 ? resolve() : requestAnimationFrame(step));
        requestAnimationFrame(step);
    });
}

// Polls `fn` until it returns truthy. Resolves { ok, value, ms }; never rejects, so callers decide what a timeout means.
export async function pollUntil(fn, timeoutMs = 5000, everyMs = 30) {
    const start = Date.now();
    for (;;) {
        let value;
        try { value = fn(); } catch (_) { value = false; }
        if (value) return { ok: true, value, ms: Math.round(Date.now() - start) };
        if (Date.now() - start >= timeoutMs) return { ok: false, value: null, ms: Math.round(Date.now() - start) };
        await sleep(everyMs);
    }
}

// Deterministic Math.random replacement (mulberry32).
export function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
