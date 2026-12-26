// battleAnimations.js: DOM animations for the battle: intro, attack lunges, damage, stat raise / lower and HP bars.

// The intro plays this many times faster once the player presses a key or clicks.
const INTRO_FAST_SPEED = 3.5;

// A timeline on a virtual clock: steps are [virtualMs, fn] in order. setSpeed() re-times the steps still to come, so a
// speed change mid-intro takes effect at once.
function makeIntroClock(steps) {
  let virtual = 0;
  let speed = 1;
  let last = 0;
  let timer = null;
  let next = 0;
  const advance = () => {
    const now = performance.now();
    virtual += (now - last) * speed;
    last = now;
  };
  const run = () => {
    clearTimeout(timer);
    timer = null;
    advance();
    while (next < steps.length && steps[next][0] <= virtual) {
      const fn = steps[next++][1];
      fn();
    }
    if (next < steps.length) timer = setTimeout(run, Math.max(0, (steps[next][0] - virtual) / speed));
  };
  return {
    start() { last = performance.now(); run(); },
    setSpeed(s) { advance(); speed = s; run(); },
    speed: () => speed,
  };
}
class BattleAnimations {
  constructor() {
    this.container = null;
    this.battleUI = null;
    // The stat raise / lower effect, playStatFx from battle/battleStatFx.js (an ES module; this file is a classic script, so
    // battleUI.js hands it in). Without it the step just goes on.
    this.statFx = (sprite, changes, done) => { if (done) done(); };
  }

  setContainer(container) {
    this.container = container;
  }

  setBattleUI(battleUI) {
    this.battleUI = battleUI;
  }



  playIntroAnimation(callback, commandPromptCallback, playerName) {
    if (!this.container) return;


    const backgroundImage = new Image();
    backgroundImage.src = '/games/switch/images/battleUI/derse.png';

    backgroundImage.onload = () => {
      this.startIntroSequence(callback, commandPromptCallback, playerName);
    };

    backgroundImage.onerror = () => {
      console.warn('[INTRO] Background image failed to load, continuing anyway');
      this.startIntroSequence(callback, commandPromptCallback, playerName);
    };
  }

  // The intro is a ~1.9 s timeline on a virtual clock (makeIntroClock below). A fresh key press or a click during it runs
  // the rest at INTRO_FAST_SPEED times the pace: the same animation, just quicker. Timings are in virtual ms.
  startIntroSequence(callback, commandPromptCallback, playerName) {
    const startedAt = performance.now();

    const fadeToBlack = document.createElement('div');
    fadeToBlack.id = 'fadeToBlack';
    const fadeInDuration = 0.12;
    fadeToBlack.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 1);
      z-index: 198;
      pointer-events: none;
      opacity: 0;
      transition: opacity ${fadeInDuration}s ease-in;
    `;
    document.body.appendChild(fadeToBlack);

    requestAnimationFrame(() => {
      fadeToBlack.style.opacity = '1';
    });

    const strifeContainer = document.createElement('div');
    strifeContainer.id = 'strifeContainer';
    strifeContainer.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      z-index: 200;
      pointer-events: none;
    `;

    const strifeImage = document.createElement('img');
    strifeImage.src = '/games/switch/images/battleUI/strife.png';
    strifeImage.style.cssText = `
      image-rendering: pixelated;
      image-rendering: -moz-crisp-edges;
      image-rendering: crisp-edges;
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      opacity: 0;
    `;
    strifeContainer.appendChild(strifeImage);
    document.body.appendChild(strifeContainer);

    this.container.style.background = 'transparent';
    this.container.style.opacity = '0';

    // In a squad battle the whole formation on each side slides in (a 1 vs 1 has one sprite per side).
    const squad = !!this.battleUI?.squadView;
    const playerSprites = squad ? [...this.container.querySelectorAll('.sq-slot.sq-ally')] : [this.container.querySelector('.player-sprite-container')];
    const enemySprites = squad ? [...this.container.querySelectorAll('.sq-slot.sq-enemy')] : [this.container.querySelector('.enemy-sprite-container')];
    const enemyPanel = this.container.querySelector('.enemy-panel');
    const playerPanel = this.container.querySelector('.player-panel');
    const actionsContainer = this.container.querySelector('.actions');

    playerSprites.filter(Boolean).forEach((playerSprite) => {
      playerSprite.style.transition = 'none';
      playerSprite.style.transform = 'translateX(-300px)';
      playerSprite.style.opacity = '1';
    });
    enemySprites.filter(Boolean).forEach((enemySprite) => {
      enemySprite.style.transition = 'none';
      enemySprite.style.transform = 'translateX(300px)';
      enemySprite.style.opacity = '1';
    });
    if (enemyPanel) {
      enemyPanel.style.transition = 'none';
      enemyPanel.style.transform = 'translateX(300px)';
      enemyPanel.style.opacity = '1';
    }
    // The player's vial rides in with the player (it sits over the head).
    if (playerPanel) {
      playerPanel.style.transition = 'none';
      playerPanel.style.transform = 'translateX(-300px)';
    }

    if (actionsContainer) {
      actionsContainer.style.transition = 'none';
      actionsContainer.style.transform = 'translateX(-400px)';
      actionsContainer.style.opacity = '0';
    } else {
      console.warn('[INTRO] actionsContainer NOT FOUND!');
    }

    let blackBackground = null;
    // Durations are written in seconds at the current speed, so a sped-up step animates faster too.
    const sec = (s) => `${(s / clock.speed()).toFixed(3)}s`;

    const finish = () => {
      window.removeEventListener('keydown', speedUp);
      window.removeEventListener('pointerdown', speedUp);
      if (blackBackground && document.body.contains(blackBackground)) document.body.removeChild(blackBackground);
      if (document.body.contains(strifeContainer)) document.body.removeChild(strifeContainer);
      this.container.style.background = '';
      if (callback) callback();
    };

    const clock = makeIntroClock([
      // 120 ms: the fade-in to black ends; the black stays up behind the strife card and the battle shows.
      [120, () => {
        blackBackground = document.createElement('div');
        blackBackground.id = 'blackBackground';
        blackBackground.style.cssText = `
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 1);
          z-index: 199;
          pointer-events: none;
          opacity: 1;
          transition: opacity ${sec(0.25)} ease-out;
        `;
        document.body.appendChild(blackBackground);
        if (document.body.contains(fadeToBlack)) document.body.removeChild(fadeToBlack);
        strifeImage.style.opacity = '1';
        this.container.style.opacity = '1';
      }],
      // 300 ms: the STRIFE! card slides in and the two sides slide in.
      [300, () => {
        strifeImage.style.transition = `top ${sec(0.5)} ease-in-out, transform ${sec(0.5)} ease-in-out`;
        strifeImage.style.top = '10%';
        strifeImage.style.transform = 'translate(-50%, 0)';
        const slide = `transform ${sec(0.4)} ease-out`;
        [...playerSprites, ...enemySprites].filter(Boolean).forEach((sprite) => {
          sprite.style.transition = slide;
          sprite.style.transform = 'translateX(0)';
        });
        if (enemyPanel) {
          enemyPanel.style.transition = slide;
          enemyPanel.style.transform = 'translateX(0)';
        }
        if (playerPanel) {
          playerPanel.style.transition = slide;
          playerPanel.style.transform = 'translateX(0)';
        }
      }],
      // 380 ms: the black lifts off the battle.
      [380, () => {
        blackBackground.style.opacity = '0';
      }],
      // 800 ms: the STRIFE! card fades out.
      [800, () => {
        strifeImage.style.transition = `opacity ${sec(0.2)} ease-out`;
        strifeImage.style.opacity = '0';
      }],
      // 850 ms: the strife button column slides in.
      [850, () => {
        const column = this.container.querySelector('.actions');
        if (column) {
          column.style.transition = `transform ${sec(0.3)} ease-out, opacity ${sec(0.3)} ease-out`;
          column.style.transform = 'translateX(0)';
          column.style.opacity = '1';
        } else {
          console.warn('[INTRO] actionsContainer NOT FOUND at slide-in time!');
        }
      }],
      // 1150 ms: one bright band sweeps once across the strife buttons (css/switch-battle-fx.css .intro-shine). Each button
      // gets its own clipping window with a copy of the band, offset so the copies line up into one band over the whole
      // column and nothing shows between or beside the buttons. Positions are read now, so it follows the column's real size.
      [1150, () => {
        const buttons = [...this.container.querySelectorAll('.actions .action-button')];
        if (buttons.length) {
          const rects = buttons.map((b) => b.getBoundingClientRect());
          const left = Math.min(...rects.map((r) => r.left));
          const top = Math.min(...rects.map((r) => r.top));
          const width = Math.max(...rects.map((r) => r.right)) - left;
          const height = Math.max(...rects.map((r) => r.bottom)) - top;
          // The band leans 20deg, so it starts and ends a lean's width past each edge and never parks in view.
          const bandWidth = Math.round(width * 0.3);
          const lean = Math.ceil(Math.tan(Math.PI / 9) * height / 2);
          const px = (v) => `${Math.round(v)}px`;
          const shine = document.createElement('div');
          shine.className = 'intro-shine';
          for (const r of rects) {
            const win = document.createElement('div');
            win.className = 'intro-shine-window';
            for (const [k, v] of Object.entries({ left: r.left, top: r.top, width: r.width, height: r.height })) win.style.setProperty(k, px(v));
            const band = document.createElement('div');
            band.className = 'intro-shine-band';
            const dx = left - r.left;
            band.style.setProperty('top', px(top - r.top));
            band.style.setProperty('width', px(bandWidth));
            band.style.setProperty('height', px(height));
            band.style.setProperty('--shine-from', px(dx - bandWidth - lean));
            band.style.setProperty('--shine-to', px(dx + width + lean));
            win.appendChild(band);
            shine.appendChild(win);
          }
          document.body.appendChild(shine);
          shine.addEventListener('animationend', () => shine.remove(), { once: true });
          setTimeout(() => shine.remove(), 1600);
        } else {
          console.warn('[INTRO] no strife buttons for the shine effect');
        }

        if (commandPromptCallback) {
          commandPromptCallback(`==> ${playerName}: Engage in STRIFE!`);
        }
      }],
      // 1900 ms: the intro is over; the first menu opens.
      [1900, finish],
    ]);

    // Any fresh key press or click speeds the rest up. Auto-repeat and events from before the intro started don't count.
    const speedUp = (e) => {
      if (e.repeat) return;
      if (e.timeStamp && e.timeStamp < startedAt) return;
      clock.setSpeed(INTRO_FAST_SPEED);
    };
    window.addEventListener('keydown', speedUp);
    window.addEventListener('pointerdown', speedUp);

    clock.start();
  }

  // strike (optional): schedules the impact, see strikeGate. Without it the impact comes 5 frames in, as before.
  playAttackAnimationWithResult(isPlayer = false, moveData = null, didHit = true, callback, strike) {

    if (!this.container) {
      if (callback) callback();
      return;
    }

    const attackerSprite = isPlayer ? '.player-sprite' : '.enemy-sprite';
    const defenderSprite = isPlayer ? '.enemy-sprite' : '.player-sprite';
    const defenderPanel = isPlayer ? '.enemy-panel' : '.player-panel';

    const attacker = this.container.querySelector(attackerSprite);
    const defender = this.container.querySelector(defenderSprite);
    const defenderPanelEl = this.container.querySelector(defenderPanel);

    if (!attacker) {
      if (callback) callback();
      return;
    }

    if (moveData && moveData.effect && moveData.effect.type === 'statChange') {
      // A stat move: the stepped raise / lower effect on whoever it changes (battleStatFx.js).
      const stats = moveData.effect.stats || {};
      // A status item's raise has no impact of its own: the strike (if any) fires at once so its effect still plays.
      if (strike) strike(() => {});
      if (moveData.effect.target === 'self') {
        this.statFx(attacker, Object.keys(stats).length ? stats : { stat: 1 }, callback);
      } else if (moveData.effect.target === 'enemy') {
        this.statFx(defender, Object.keys(stats).length ? stats : { stat: -1 }, callback);
      } else {
        if (callback) callback();
      }
    } else if (moveData && moveData.type === 'special' && moveData.power > 0) {
      this.playRangedAttackAnimation(attacker, defender, defenderPanelEl, isPlayer, callback, strike);
    } else if (moveData && moveData.type === 'physical' && moveData.power > 0) {
      this.playPhysicalAttackAnimation(attacker, defender, defenderPanelEl, isPlayer, didHit, callback, strike);
    } else {
      this.playPhysicalAttackAnimation(attacker, defender, defenderPanelEl, isPlayer, didHit, callback, strike);
    }
  }

  // The melee hit, timed in 25 fps frames (40 ms) like the Homestuck strife flash: a short wind-up (a step back and a squash), a snap
  // dash to the target in 2 frames, the impact (the whole frame flashes white, the target is knocked back and recoils in 3 stepped
  // frames), a short hold, then the attacker hops back in 3 stepped frames. Every pose is a stepped transform, no easing.
  // `strike(hit)` schedules the impact: by default 5 frames in; the sprite frame animation (battleUIAnimations.js) passes its own,
  // which calls hit at the strike frame and may return a Promise for the animation's end. The impact and everything after it is timed
  // from the impact, and the callback waits for the animation to end too.
  playPhysicalAttackAnimation(attacker, defender, defenderPanel, isPlayer, didHit = true, callback, strike) {

    if (!attacker) {
      console.error('[ANIMATION] Attacker element not found!');
      if (callback) callback();
      return;
    }

    const FRAME = 40;
    const originalTransform = attacker.style.transform;
    const originalAnimation = attacker.style.animation;
    // The dash goes from the attacker's real place to the target's (1 vs 1 and squad alike, as in the strife flash).
    const lunge = this.squadLungeVector(attacker, defender);
    const vec = lunge || { x: isPlayer ? 150 : -150, y: 0 };   // no target element: the old fixed lunge
    const len = Math.hypot(vec.x, vec.y) || 1;
    const dir = { x: vec.x / len, y: vec.y / len };   // from the attacker toward the target
    const slot = attacker.closest('.sq-slot');
    if (slot) slot.classList.add('sq-acting');

    const at = (f, ox = 0, oy = 0, scale = '') => `translate(${Math.round(vec.x * f + ox)}px, ${Math.round(vec.y * f + oy)}px)${scale}`;
    const pose = (el, t) => { el.style.transform = t; };
    const later = (ms, fn) => setTimeout(fn, ms);

    attacker.style.animation = 'none';
    attacker.style.transition = 'none';

    // Wind-up, 3 frames: step back along the line of the dash and squash.
    pose(attacker, `translate(${Math.round(-dir.x * 6)}px, ${Math.round(-dir.y * 6)}px) scale(1.04, 0.95)`);
    later(FRAME, () => pose(attacker, `translate(${Math.round(-dir.x * 12)}px, ${Math.round(-dir.y * 12)}px) scale(1.06, 0.92)`));
    // The dash: 2 frames, half way then there, stretched along the way.
    later(FRAME * 3, () => { pose(attacker, at(0.55, 0, 0, ' scale(1.18, 1.0)')); attacker.style.filter = 'brightness(1.3)'; });

    // The impact. Everything after it is timed from here.
    const hit = () => {
      pose(attacker, at(1, 0, 0, ' scale(1.1)'));
      if (didHit) {
        this.playHitFlash();
        if (defender) {
          defender.style.animation = 'none';
          defender.style.transition = 'none';
          defender.style.filter = 'brightness(1.5) saturate(1.5)';
          const knock = (d, tilt) => pose(defender, `translate(${Math.round(dir.x * d)}px, ${Math.round(dir.y * d * 0.3)}px) rotate(${tilt}deg)`);
          knock(14, dir.x >= 0 ? 4 : -4);
          later(FRAME, () => knock(28, dir.x >= 0 ? 9 : -9));
          later(FRAME * 2, () => knock(34, dir.x >= 0 ? 12 : -12));
          // The target recovers, 3 stepped frames, after the attacker has started back.
          later(FRAME * 7, () => knock(22, dir.x >= 0 ? 7 : -7));
          later(FRAME * 8, () => knock(10, dir.x >= 0 ? 3 : -3));
          later(FRAME * 9, () => { defender.style.transform = ''; defender.style.filter = ''; });
        }
        if (defenderPanel) defenderPanel.classList.add('damage-shake');
      }
      // The attacker holds the contact for 4 frames (a miss gets away at once), then hops back: 3 frames with a small arc.
      const tBack = didHit ? FRAME * 4 : FRAME;
      later(tBack, () => { pose(attacker, at(0.66, 0, -10, ' scale(1.05)')); attacker.style.filter = ''; });
      later(tBack + FRAME, () => pose(attacker, at(0.33, 0, -14)));
      later(tBack + FRAME * 2, () => pose(attacker, at(0.08, 0, -5)));
      later(tBack + FRAME * 3, () => pose(attacker, originalTransform || ''));
      later(Math.max(tBack + FRAME * 4, FRAME * 10) + 200, () => whenDone(() => {
        if (defender) {
          defender.style.animation = '';
          defender.style.transition = '';
          defender.style.transform = '';
          defender.style.filter = '';
        }
        if (defenderPanel) defenderPanel.classList.remove('damage-shake');
        attacker.style.transition = '';
        attacker.style.animation = originalAnimation;
        if (slot) slot.classList.remove('sq-acting');
        if (callback) callback();
      }));
    };
    const whenDone = this.strikeGate(strike, hit, FRAME * 5);
  }

  // Schedules an attack's impact (`hit`) through `strike`, or by default after `defaultMs`. Returns whenDone(fn): runs fn at once, or
  // once the strike's animation has ended when it returned a Promise (so an attack never ends before its own frames).
  strikeGate(strike, hit, defaultMs) {
    let animDone = true;
    const waiting = [];
    const whenDone = (fn) => { if (animDone) fn(); else waiting.push(fn); };
    if (strike) {
      const pending = strike(hit);
      if (pending && typeof pending.then === 'function') {
        animDone = false;
        pending.then(() => {
          animDone = true;
          waiting.splice(0).forEach((fn) => fn());
        });
      }
    } else {
      setTimeout(hit, defaultMs);
    }
    return whenDone;
  }

  // The impact flash: the whole frame washes toward white for a 25 fps frame, then once more, weaker (css/switch-battle-motion.css;
  // toned down under prefers-reduced-motion).
  playHitFlash() {
    const flash = document.createElement('div');
    flash.className = 'battle-hit-flash';
    document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 260);
  }

  // The translation (in the sprite's own, unscaled pixels) that carries the attacker onto the defender: the two sprites end up
  // overlapping a little, the contact frame of the strife flash. Used in 1 vs 1 and squad battles; null with no defender.
  squadLungeVector(attacker, defender) {
    if (!defender || !this.container || !this.container.offsetWidth) return null;
    const k = this.container.getBoundingClientRect().width / this.container.offsetWidth || 1;
    const a = attacker.getBoundingClientRect();
    const d = defender.getBoundingClientRect();
    const dx = (d.left + d.width / 2 - (a.left + a.width / 2)) / k;
    const dy = (d.top + d.height / 2 - (a.top + a.height / 2)) / k;
    const dist = Math.hypot(dx, dy) || 1;
    const keep = Math.min(dist, (a.width + d.width) / 2 / k * 0.55);
    const f = (dist - keep) / dist;
    return { x: Math.round(dx * f), y: Math.round(dy * f) };
  }

  // The projectile flies for 400 ms; the impact comes with `strike` (default: 400 ms in), and the callback waits for its animation.
  playRangedAttackAnimation(attacker, defender, defenderPanel, isPlayer, callback, strike) {
    const attackerRect = attacker.getBoundingClientRect();
    const defenderRect = defender ? defender.getBoundingClientRect() : null;

    if (!defenderRect) {
      if (callback) callback();
      return;
    }

    const projectile = document.createElement('div');
    projectile.style.cssText = `
      position: fixed;
      width: 20px;
      height: 20px;
      background: radial-gradient(circle, #ffff00 0%, #ff8800 50%, #ff0000 100%);
      border-radius: 50%;
      box-shadow: 0 0 15px #ffff00, 0 0 30px #ff8800;
      z-index: 9999;
      left: ${attackerRect.left + attackerRect.width / 2}px;
      top: ${attackerRect.top + attackerRect.height / 2}px;
      pointer-events: none;
    `;
    document.body.appendChild(projectile);

    attacker.style.transition = 'transform 0.1s ease-out';
    attacker.style.transform = isPlayer ? 'scale(1.15)' : 'scale(1.15)';

    const targetX = defenderRect.left + defenderRect.width / 2;
    const targetY = defenderRect.top + defenderRect.height / 2;

    requestAnimationFrame(() => {
      projectile.style.transition = 'left 0.4s ease-out, top 0.4s ease-out';
      projectile.style.left = `${targetX}px`;
      projectile.style.top = `${targetY}px`;
    });

    setTimeout(() => {
      attacker.style.transform = '';
    }, 100);

    const impact = () => {
      projectile.style.opacity = '0';
      projectile.style.transform = 'scale(2)';
      projectile.style.transition = 'opacity 0.2s, transform 0.2s';

      if (defender) defender.classList.add('damage-shake');
      if (defenderPanel) defenderPanel.classList.add('damage-shake');
      this.playHitFlash();

      setTimeout(() => whenDone(() => {
        document.body.removeChild(projectile);
        if (defender) defender.classList.remove('damage-shake');
        if (defenderPanel) defenderPanel.classList.remove('damage-shake');
        attacker.style.transition = '';
        if (callback) callback();
      }), 300);
    };
    const whenDone = this.strikeGate(strike, impact, 400);
  }

  playDamageAnimation(isPlayer = false) {
    if (!this.container) return;

    const panel = isPlayer ? '.player-panel' : '.enemy-panel';
    const element = this.container.querySelector(panel);
    if (element) {
      element.classList.add('damage-shake');
      setTimeout(() => {
        element.classList.remove('damage-shake');
      }, 500);
    }
  }

  // The HEALTH VIAL's rod slides to the new HP (about 3 frames, see battleVial.js); no trailing "lost" part.
  animateHealthBar(type, oldHP, newHP, maxHP, container) {
    if (!container || !this.battleUI || !(maxHP > 0)) return;
    this.battleUI.setSideVial(type, newHP / maxHP);
  }

  // A stat raise / lower from a strife action or a potion: the stepped effect on the side's sprite (battleStatFx.js). In a squad
  // battle the acting pair carries the player-sprite / enemy-sprite classes.
  playStatWaveEffect(target, statChange, isPlayer, callback) {
    const sprite = this.container && this.container.querySelector(isPlayer ? '.player-sprite' : '.enemy-sprite');
    this.statFx(sprite, statChange, callback);
  }
}
