// clipWorker.js: compiles the animation clips on a second thread. It gets a list of clip keys (render/clipStore.js) and posts
// the compiled data back in batches of 8, with the buffers moved, not copied. No DOM and no three.
import { CLIPS } from './index.js';
import { clipEntries, compileEntries } from '../render/clipStore.js';

const BATCH = 8;
const entries = clipEntries(CLIPS);

self.onmessage = (e) => {
  const keys = e.data;
  for (let i = 0; i < keys.length; i += BATCH) {
    const batch = compileEntries(entries, keys.slice(i, i + BATCH));
    const moved = batch.flatMap(({ data }) => [data.keyT.buffer, data.keyEase.buffer, data.keyHips.buffer, data.keyQ.buffer, data.animated.buffer]);
    self.postMessage(batch, moved);
  }
};
