// stageFit.js: scales the fixed 640x480 game stage (#gameStage, holding the canvas and every overlay) to fit the window.
// The scale is shared/stageScale.js, the aspect ratio is kept. The frame is sized to the
// scaled stage so layout, getBoundingClientRect() and mouse mapping all agree. Classic script, runs before the game.
(function () {
  var W = 640, H = 480;
  var SETTINGS_W = 436;   // the settings panel (420) and a little air

  function fit() {
    var frame = document.getElementById('gameFrame');
    var stage = document.getElementById('gameStage');
    if (!frame || !stage) return;
    var room = { w: window.innerWidth, h: window.innerHeight };
    var container = null;
    // Touch (touchControls.js): the controls take a panel at the bottom (portrait) or a column on each side (landscape).
    // #gameContainer is inset by the same amounts in css/switch-touch.css, so its box is the room left for the stage.
    if (document.documentElement.classList.contains('sw-touch')) {
      // Not sw-portrait: that is the class of the dialogue's character pictures, which take no taps.
      var upright = window.innerHeight > window.innerWidth;
      document.documentElement.classList.toggle('sw-upright', upright);
      document.documentElement.classList.toggle('sw-sideways', !upright);
      container = document.getElementById('gameContainer');
      if (container) room = { w: container.clientWidth, h: container.clientHeight };
    }
    var s = window.gsStageScale(room.w, room.h);
    // A window open on a touch screen (gameUI.js syncTouchWindow): its text needs more than the fitted size. The stage fills
    // the room one way and a finger moves it the other way (#gameContainer scrolls, css/switch-touch.css). The settings
    // panel is narrower than the stage, so there the panel fills the width.
    var root = document.documentElement;
    var settings = root.classList.contains('sw-settings');
    if (settings) s = Math.max(s, Math.min(room.w / SETTINGS_W, 1.2));
    else if (root.classList.contains('sw-window')) s = Math.max(s, Math.min(Math.max(room.w / W, room.h / H), 1.2));
    root.classList.toggle('sw-pan', W * s > room.w + 4 || H * s > room.h + 4);
    frame.style.width = Math.round(W * s) + 'px';
    frame.style.height = Math.round(H * s) + 'px';
    stage.style.transform = 'scale(' + s + ')';
    document.documentElement.style.setProperty('--sw-scale', String(s));
    window.__swScale = s;
    if (settings && container) container.scrollLeft = (container.scrollWidth - container.clientWidth) / 2;
  }

  window.swFitStage = fit;
  window.addEventListener('resize', fit);
  // Phones report the new window size a little after orientationchange, so fit again once it has settled.
  window.addEventListener('orientationchange', function () { fit(); setTimeout(fit, 300); });
  fit();

  // Canvas text uses the pixel font; ask for it now so the first frames already draw with it.
  if (document.fonts && document.fonts.load) {
    document.fonts.load('8px "Press Start 2P"').catch(function () {});
  }
})();
