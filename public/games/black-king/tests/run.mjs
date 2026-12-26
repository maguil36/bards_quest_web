// run.mjs: node tests/run.mjs [suite...]
import { readdirSync } from 'node:fs';
import { tests } from './kit.mjs';
const here = new URL('.', import.meta.url);
const all = readdirSync(here).filter((f) => f.endsWith('.test.mjs')).map((f) => f.replace('.test.mjs', ''));
const wanted = process.argv.slice(2).filter((a) => a !== 'all');
const unknown = wanted.filter((w) => !all.includes(w));
if (unknown.length) { console.error(`Unknown suite: ${unknown.join(', ')}. Suites: ${all.join(', ')}`); process.exit(2); }
let failed = 0, count = 0;
for (const suite of wanted.length ? wanted : all) {
  tests.length = 0;
  await import(new URL(`${suite}.test.mjs`, here));
  console.log(`== ${suite}`);
  for (const { name, fn } of [...tests]) {
    count++;
    try { await fn(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); }
  }
}
console.log(`\n${count - failed}/${count} passed`);
process.exit(failed ? 1 : 0);
