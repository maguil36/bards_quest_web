// reducedMotion.js: true when the player asks for less motion (prefers-reduced-motion). Effects check it before they move.
export const reducedMotion = () => typeof window !== 'undefined'
  && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
