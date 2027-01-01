// clockSprite.js: the time aspect's clock (src/sprites/time.ts describes its config). render(container, config) fills
// the left sprite with it and starts the hands.
//
// Modes 'loop' and 'final' run through a list of times. An entry is a number of seconds, { jump, value } (go there at
// once) or { pause, value } (stay there for `pause` seconds). The dates are a list of the same length: { year, month,
// day }, 'NaN' (no date shown), or a date inside a jump or pause entry.

const DAY_SECONDS = 86400;

const valueOf = (entry) => (entry && typeof entry === 'object' && 'value' in entry ? entry.value : entry);

function utcSeconds(now) {
  return now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds();
}
function utcDate(now) {
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1, day: now.getUTCDate() };
}

function parseTime(text) {
  if (text === 'random') return Math.floor(Math.random() * DAY_SECONDS);
  const [h, m, s] = text.split(':').map(Number);
  return h * 3600 + (m || 0) * 60 + (s || 0);
}
function parseDate(text) {
  if (text === 'NaN') return 'NaN';
  const [year, month, day] = text.split(':').map(Number);
  return { year, month, day };
}

// 'j 12:00:00' jumps there, '= 5' stays at the previous value for 5 seconds.
function parseEntry(text, previous, parse) {
  if (text.startsWith('j ')) return { jump: true, value: parse(text.substring(2)) };
  if (text.startsWith('= ')) return { pause: parseInt(text.substring(2)), value: previous };
  return parse(text);
}
const timeEntry = (text, previous) => parseEntry(text, previous, parseTime);
// '+ 2' is two days after the previous date. Without a text the previous date stays.
function dateEntry(text, previous) {
  if (!text) return previous;
  if (text.startsWith('+ ')) {
    const d = new Date(previous.year, previous.month - 1, previous.day + parseInt(text.substring(2)));
    return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
  }
  return parseEntry(text, previous, parseDate);
}

function buildSequence(config) {
  const times = [timeEntry(config.startTime, 0)];
  const dates = [dateEntry(config.startDate, utcDate(new Date()))];
  let lastDate = valueOf(dates[0]);
  const add = (time, dateText) => {
    times.push(timeEntry(time, valueOf(times[times.length - 1])));
    const date = dateEntry(dateText, lastDate);
    dates.push(date);
    if (date !== 'NaN') lastDate = valueOf(date);   // a hidden date is not what the next one counts from
  };
  (config.middleTimes || []).forEach((time, i) => add(time, config.middleDates?.[i]));
  add(config.endTime, config.endDate);
  return { times, dates };
}

const two = (n) => String(n).padStart(2, '0');

function draw(ctx, label, seconds, date) {
  ctx.clearRect(0, 0, 72, 72);
  ctx.fillStyle = '#B70D0E';
  ctx.beginPath();
  ctx.arc(36, 36, 32, 0, Math.PI * 2);
  ctx.fill();
  if (label) label.textContent = date === 'NaN' ? '' : `${date.year}:${two(date.month)}:${two(date.day)}`;
  if (isNaN(seconds)) return;   // no hands

  const s = Math.floor(seconds % 60), m = Math.floor((seconds % 3600) / 60), h = Math.floor(seconds / 3600) % 12;
  ctx.strokeStyle = ctx.fillStyle = '#FF2106';
  const hand = (angle, length, width) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(36, 36);
    ctx.lineTo(36 + Math.sin(angle) * length, 36 - Math.cos(angle) * length);
    ctx.stroke();
  };
  hand((h + m / 60) * (Math.PI / 6), 15, 3);
  hand((m + s / 60) * (Math.PI / 30), 22, 2);
  hand(s * (Math.PI / 30), 26, 1);
  ctx.beginPath();
  ctx.arc(36, 36, 3, 0, Math.PI * 2);
  ctx.fill();
}

export function render(container, config) {
  container.innerHTML = `
        <div style="position: relative; width: 72px; height: 72px;">
          <div id="clock-date" style="position: absolute; top: -16px; left: 0; right: 0; font-size: 10px; font-weight: bold; color: #FF2106; font-family: monospace; text-align: center;"></div>
          <canvas id="clock-canvas" width="72" height="72" style="display: block;"></canvas>
        </div>
      `;
  startClock(container.querySelector('#clock-canvas'), container.querySelector('#clock-date'), config);
}

function startClock(canvas, label, config) {
  const ctx = canvas.getContext('2d');
  const live = (config.mode || 'default') === 'default';
  const speed = config.speed || 1;
  const { times, dates } = live ? { times: [], dates: [] } : buildSequence(config);
  let index = 0, seconds = NaN, date = 'NaN', pause = 0;
  let running = (config.trigger || 'automatic') === 'automatic';
  let last = Date.now(), drawn = '';

  // Arrive at entry i. The hands only move at once (`snap`) for a pause or the first entry; otherwise they run there.
  function enter(i, snap) {
    index = i;
    if (times[i].pause) pause = times[i].pause;
    if (snap || times[i].pause) seconds = valueOf(times[i]);
    date = valueOf(dates[i]);
  }
  function next() {
    if (index + 1 < times.length) enter(index + 1, false);
    else if (config.mode === 'loop') enter(0, true);
  }
  function step(dt) {
    if (pause > 0) {
      pause -= dt;
      if (pause > 0) return;
      pause = 0;
      if (index + 1 < times.length) enter(index + 1, true);   // after a pause the hands are at the next time at once
      return;
    }
    const target = valueOf(times[index]);
    const { jump } = times[index];
    if (jump) seconds = target;
    else if (seconds < target) seconds = Math.min(target, seconds + dt);
    if (jump || seconds >= target) next();
  }

  if (config.trigger === 'click') {
    canvas.style.cursor = 'pointer';
    canvas.addEventListener('click', () => { if (!running) { running = true; last = Date.now(); frame(); } });
  }
  if (!live) enter(0, true);

  // Real seconds until the drawing can change. Infinity: it never will (until a click).
  function untilChange() {
    if (!running) return Infinity;
    if (live) return 1 - (Date.now() % 1000) / 1000;
    if (pause > 0) return pause / speed;
    const hasNext = index + 1 < times.length || config.mode === 'loop';
    const target = valueOf(times[index]);
    if (times[index].jump) return hasNext || !Object.is(seconds, target) ? 0 : Infinity;
    if (seconds < target) return (Math.min(Math.floor(seconds) + 1, target) - seconds) / speed;
    if (seconds >= target) return hasNext ? 0 : Infinity;
    return Infinity;
  }

  function frame() {
    if (!canvas.isConnected) return;   // the sprite was replaced
    const now = new Date();
    if (live && (running || !drawn)) {
      seconds = utcSeconds(now);
      date = utcDate(now);
    } else if (!live && running) {
      step((now - last) / 1000 * speed);
    }
    last = +now;
    const shown = `${Math.floor(seconds)} ${JSON.stringify(date)}`;
    if (shown !== drawn) { drawn = shown; draw(ctx, label, seconds, date); }
    // Sleeps until the next change when that is more than a frame away. A hidden page sleeps on until it is shown.
    const wait = untilChange();
    if (wait === Infinity) return;
    if (wait > 0.02) setTimeout(() => (document.hidden ? requestAnimationFrame(frame) : frame()), Math.min(wait, 3600) * 1000);
    else requestAnimationFrame(frame);
  }
  frame();
}
