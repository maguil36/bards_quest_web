// pace.js: when to draw, and how sharp the picture is. Pure, no DOM, so Node tests can run it.
// The screen's own beat is the usual interval between frames (its 10th percentile, between BUDGET.beatMin and a 60 Hz beat). A frame is
// missed when it takes much longer than that. The resolution goes down only when frames are missed and the processor is
// not to blame: when the frame's own work fills most of the interval, a blurrier picture helps nothing. It goes up again
// when nothing is missed. One long frame (a hiccup) changes nothing in a window of good ones.
// Paused, the picture is drawn at most PAUSED_FPS times a second. Not visible, nothing is drawn. The first frame after a change
// (a resume, a resize) is drawn as soon as the picture is visible.

const PAUSED_FPS = 30;
const EARLY_MS = 4;        // frames come at the screen's own beat, so one this much early counts as on time
const SLOWEST_BEAT = 1000 / 60;  // the beat never counts as longer than a 60 Hz screen's
const FAST_BEAT = 15;      // a beat under this is a screen faster than 60 Hz
const DECIDE_EVERY = 15;   // frames between two decisions

export function createPace(BUDGET) {
  const n = BUDGET.sampleFrames;
  const intervals = new Float32Array(n), busy = new Float32Array(n), sorted = new Float32Array(n);
  const longest = Math.floor(n * 0.1), keep = n - longest;   // the mean interval leaves out the longest tenth
  const beatAt = Math.floor(n * 0.1);                        // index of the 10th percentile in the sorted window
  let count = 0, head = 0, clock = 0, since = DECIDE_EVERY;
  let readyDown = 0, readyUp = 0, lastUp = -Infinity, upWait = BUDGET.upCooldown, beat = 0;
  let changedFlag = true, lastDraw = -Infinity;

  // The decision for a full window: 'down', 'up' or null. Reads the window; allocates nothing.
  function decide(scale, upReady) {
    sorted.set(intervals); sorted.sort();
    beat = Math.min(Math.max(sorted[beatAt], BUDGET.beatMin), SLOWEST_BEAT);
    const limit = BUDGET.missedBy * beat;
    let missed = 0, sumBusy = 0, sumKeep = 0;
    for (let i = 0; i < n; i++) { if (intervals[i] > limit) missed++; sumBusy += busy[i]; }
    for (let i = 0; i < keep; i++) sumKeep += sorted[i];
    const missedShare = missed / n;
    const floor = beat < FAST_BEAT ? BUDGET.fastScreenMin : BUDGET.scaleMin;
    if (missedShare > BUDGET.missedDown && sumBusy / n < BUDGET.cpuShare * (sumKeep / keep) && scale > floor + 1e-4) return 'down';
    if (upReady && missedShare <= BUDGET.missedUp && scale < BUDGET.scaleMax - 1e-4) return 'up';
    return null;
  }

  return {
    // One frame's interval and its own busy time (ms), the real time since the last frame (s), and the scale now. Returns the scale.
    sample(intervalMs, busyMs, dt, scale) {
      intervals[head] = intervalMs; busy[head] = busyMs;
      head = (head + 1) % n;
      if (count < n) count++;
      clock += dt; since++;
      if (count < n || since < DECIDE_EVERY || clock < readyDown) return scale;
      since = 0;
      const what = decide(scale, clock >= readyUp);
      if (what === 'down') {
        // A step up that had to be taken back within `regret` seconds doubles the wait before the next one.
        const regretted = clock - lastUp <= BUDGET.regret;
        upWait = regretted ? Math.min(upWait * 2, BUDGET.upCooldownMax) : BUDGET.upCooldown;
        readyUp = clock + upWait; readyDown = clock + BUDGET.downCooldown;
        count = 0;
        const floor = beat < FAST_BEAT ? BUDGET.fastScreenMin : BUDGET.scaleMin;
        return Math.max(floor, scale - BUDGET.scaleStep);
      }
      if (what === 'up') {
        lastUp = clock; readyUp = clock + upWait; readyDown = clock + BUDGET.downCooldown;
        count = 0;
        return Math.min(BUDGET.scaleMax, scale + BUDGET.scaleStep);
      }
      return scale;
    },

    // Whether this frame draws the picture. now: the frame time in ms.
    draws({ paused, visible, now }) {
      if (!visible) return false;
      if (changedFlag) { changedFlag = false; lastDraw = now; return true; }
      if (!paused) return true;
      if (now - lastDraw < 1000 / PAUSED_FPS - EARLY_MS) return false;
      lastDraw = now;
      return true;
    },

    // A resume or a resize: the next visible frame is drawn.
    changed() { changedFlag = true; },

    // Mean frame busy time (ms) over the samples.
    meanBusy() {
      let sum = 0;
      for (let i = 0; i < count; i++) sum += busy[i];
      return count ? sum / count : 0;
    }
  };
}
