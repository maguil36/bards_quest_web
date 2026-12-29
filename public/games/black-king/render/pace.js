// pace.js: when to draw, and how sharp the picture is. Pure, no DOM, so Node tests can run it.
// The resolution goes down only when the frames are slow and the processor is not to blame: when the frame's own work fills most
// of the interval, a blurrier picture helps nothing. It goes up again when the frames are fast.
// Paused, the picture is drawn at most PAUSED_FPS times a second. Not visible, nothing is drawn. The first frame after a change
// (a resume, a resize) is drawn as soon as the picture is visible.

const PAUSED_FPS = 30;
const EARLY_MS = 4;   // frames come at the screen's own beat, so one this much early counts as on time

export function createPace(BUDGET) {
  const n = BUDGET.sampleFrames;
  const intervals = new Float32Array(n), busy = new Float32Array(n);
  let count = 0, head = 0, cooldown = 0;
  let changedFlag = true, lastDraw = -Infinity;

  return {
    // One frame's interval and its own busy time (ms), the real time since the last frame (s), and the scale now. Returns the scale.
    sample(intervalMs, busyMs, dt, scale) {
      intervals[head] = intervalMs; busy[head] = busyMs;
      head = (head + 1) % n;
      if (count < n) count++;
      cooldown -= dt;
      if (count < n || cooldown > 0) return scale;
      let sumI = 0, sumB = 0;
      for (let i = 0; i < count; i++) { sumI += intervals[i]; sumB += busy[i]; }
      const avg = sumI / count, avgBusy = sumB / count;
      if (avg > BUDGET.slowFrameMs && avgBusy < BUDGET.cpuShare * avg && scale > BUDGET.scaleMin + 1e-4) {
        cooldown = BUDGET.downCooldown;
        return scale - BUDGET.scaleStep;
      }
      if (avg < BUDGET.fastFrameMs && scale < BUDGET.scaleMax - 1e-4) {
        cooldown = BUDGET.upCooldown;
        count = 0;
        return scale + BUDGET.scaleStep;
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
