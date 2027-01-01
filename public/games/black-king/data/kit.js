// kit.js: the parts of Alexis's toolkit that can be switched on and off. A switched off one has no key, no row on the Controls
// and stats pages and no quest step, and the fight ignores its button. Its code, look and tests stay: true brings it all back.
export const KIT = {
  invincible: false   // the Rage perk: nothing can hurt her while the bar drains (sim/rage.js, TUNING.rage.invincibleDrain)
};
// Whether a row of a table (controls, stats page) is in the kit: one with `kit: '<name>'` needs that part switched on.
export const inKit = (row) => !row.kit || KIT[row.kit];
