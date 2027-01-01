// fullscreen.js: the browser's fullscreen for the FULLSCREEN button of the settings panel. Nothing here is kept:
// the page itself says whether it is on.

export const fullscreen = {
  on: () => !!document.fullscreenElement,
  can: () => !!document.fullscreenEnabled,
  toggle() {
    if (fullscreen.on()) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  }
};
