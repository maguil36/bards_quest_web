// Pressure plate sprites (32x32 pixel art): the standard plate and Chloe's large plate, each normal and held.
// Loaded once when the page loads. pick() returns null until an image has loaded, and mapRenderer.js then
// falls back to its drawn plate, so nothing breaks if a file is missing. Drawn by GameRenderer.drawPlates.
const PlateSprites = {
  FILES: {
    standard: 'images/map/plate_standard.png',
    standardHeld: 'images/map/plate_standard_held.png',
    chloe: 'images/map/plate_chloe.png',
    chloeHeld: 'images/map/plate_chloe_held.png',
  },
  _imgs: {},

  load() {
    for (const [key, src] of Object.entries(this.FILES)) {
      const img = new Image();
      img.src = src;
      this._imgs[key] = img;
    }
  },

  // Chloe's plate when the plate's data says `only: 'chloe'`; the standard plate otherwise (boulder plates too).
  // A held plate (something on it, see MapSignals.sync) uses the held sprite.
  pick(plate, held) {
    const set = plate.only === 'chloe' ? 'chloe' : 'standard';
    const img = this._imgs[held ? set + 'Held' : set];
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  },
};
PlateSprites.load();
