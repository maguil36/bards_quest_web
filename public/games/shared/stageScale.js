// stageScale.js: how big the 640 x 480 stage is drawn in a window, for both games, so the menus and the gear have the same
// size in both. A classic script: the Switch game's stageFit.js needs it before any module runs.
// Integer scale when it wastes little space (crisp pixels), otherwise the exact fit with a small margin.
window.gsStageScale = function (w, h) {
  var MARGIN = 8;
  var s = Math.min((w - MARGIN * 2) / 640, (h - MARGIN * 2) / 480);
  if (!(s > 0)) return 1;
  var whole = Math.floor(s);
  return whole >= 1 && whole >= s * 0.85 ? whole : s;
};
