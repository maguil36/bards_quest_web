// stageFit.js: scales the fixed 640x480 game stage (#gameStage, holding the canvas and every overlay) to fit the window.
// The scale is shared/stageScale.js, the aspect ratio is kept. The frame is sized to the
// scaled stage so layout, getBoundingClientRect() and mouse mapping all agree. Classic script, runs before the game.
(function () {
  var W = 640, H = 480;

  function fit() {
    var frame = document.getElementById('gameFrame');
    var stage = document.getElementById('gameStage');
    if (!frame || !stage) return;
    var room = { w: window.innerWidth, h: window.innerHeight };
    // Touch (touchControls.js): the controls take a panel at the bottom (portrait) or a column on each side (landscape).
    // #gameContainer is inset by the same amounts in css/switch-touch.css, so its box is the room left for the stage.
    if (document.documentElement.classList.contains('sw-touch')) {
      // Not sw-portrait: that is the class of the dialogue's character pictures, which take no taps.
      var upright = window.innerHeight > window.innerWidth;
      document.documentElement.classList.toggle('sw-upright', upright);
      document.documentElement.classList.toggle('sw-sideways', !upright);
      var container = document.getElementById('gameContainer');
      if (container) room = { w: container.clientWidth, h: container.clientHeight };
    }
    var s = window.gsStageScale(room.w, room.h);
    // A window open on a touch screen (gameUI.js syncChrome sets sw-window): its text needs more than the fitted size.
    // The stage fills the height, and a finger moves it sideways (#gameContainer scrolls, css/switch-touch.css).
    if (document.documentElement.classList.contains('sw-window')) s = Math.max(s, Math.min(room.h / H, 1.2));
    document.documentElement.classList.toggle('sw-pan', W * s > room.w + 4);
    frame.style.width = Math.round(W * s) + 'px';
    frame.style.height = Math.round(H * s) + 'px';
    stage.style.transform = 'scale(' + s + ')';
    document.documentElement.style.setProperty('--sw-scale', String(s));
    window.__swScale = s;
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
