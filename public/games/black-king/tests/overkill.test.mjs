import { test, eq, near, ok } from './kit.mjs';
import { formatThousands, overkillTier, overkillScale, tallyValue, titleFontSize, TALLY_S } from '../ui/overkill.js';
import { mashOpen } from '../sim/abuse.js';

test('the counter shows thousands separators', () => {
  eq(formatThousands(0), '0');
  eq(formatThousands(999), '999');
  eq(formatThousands(1000), '1,000');
  eq(formatThousands(1234567), '1,234,567');
});
test('the colour steps white, yellow, orange, purple at 1, 3, 5 and 7 hits', () => {
  eq(overkillTier(1), 0); eq(overkillTier(2), 0);
  eq(overkillTier(3), 1); eq(overkillTier(4), 1);
  eq(overkillTier(5), 2); eq(overkillTier(6), 2);
  eq(overkillTier(7), 3); eq(overkillTier(40), 3);
});
test('the counter grows with each hit and stops at 1.5x', () => {
  near(overkillScale(1), 1);
  ok(overkillScale(2) > overkillScale(1), 'grows');
  near(overkillScale(100), 1.5);
});
test('the tally runs up in 0.15 s with ease-out and lands exactly', () => {
  eq(tallyValue(0, 100, 0), 0);
  eq(tallyValue(0, 100, TALLY_S), 100);
  eq(tallyValue(0, 100, 5), 100);
  const half = tallyValue(0, 100, TALLY_S / 2);
  ok(half > 50 && half < 100, `ease-out goes past halfway by half time, got ${half}`);
  let last = -1;
  for (let i = 0; i <= 10; i++) { const v = tallyValue(40, 90, (TALLY_S * i) / 10); ok(v >= last, 'never goes back'); last = v; }
});
test('the title is 7.5vh, and a long name is smaller so it fits 48vw', () => {
  eq(titleFontSize('Wheel of Misfortune'), 'min(7.5vh, 4.05vw)');
  const long = titleFontSize('Nothing Up My Sleeve Forever And Ever Again');
  const vw = Number(/([\d.]+)vw/.exec(long)[1]);
  ok(vw < 4, `a 43-character name must be narrower, got ${long}`);
  ok(vw * 0.62 * 43 <= 48, 'fits 48vw');
});
test('MASH stands there as long as a press counts, in every Abuse', () => {
  const a = { loop: [1, 2], time: 0.1, mashOver: false };
  ok(mashOpen(a), 'from the start');
  ok(mashOpen({ ...a, time: 2 }), 'to the end of the round');
  ok(!mashOpen({ ...a, time: 2.1 }), 'not in the finish');
  ok(!mashOpen({ ...a, mashOver: true }), 'nor once it is over');
  ok(!mashOpen(null), 'nor without an Abuse');
});
