// themeScroll.js: the page themes that change as the reader scrolls (the 'scroll' and 'crawl' transitions of the comic
// pages, started by reader.js). Both blend the colours of the two themes with the scroll, and switch data-theme
// partway down the page: 'scroll' at 50%, 'crawl' at 80%, back to the first theme when the reader scrolls up.
import { setTheme, setTransition, currentTheme } from './theme.js';

// Theme colours (must match the CSS in public/styles/01-theme.css).
const THEME_COLORS = {
  'space': { bg: '#0f1014', text: '#e8e9ec', accent: '#4da3ff', card: '#13141a', surface: '#111217' },
  'breath': { bg: '#F3F4F9', text: '#000000', accent: '#007eb4', card: '#D6DAF0', surface: '#D6DAF0' },
  'light': { bg: '#ffffff', text: '#000000', accent: '#ff8000', card: '#dddddd', surface: '#dddddd' },
  'time': { bg: 'color-mix(in srgb, #0f1014 70%, #ff4d4d 30%)', text: '#e8e9ec', accent: '#ff4d4d', card: 'color-mix(in srgb, #13141a 80%, #ff4d4d 20%)', surface: 'color-mix(in srgb, #111217 85%, #ff4d4d 15%)' },
  'heart': { bg: 'color-mix(in srgb, #0f1014 70%, #ff4da6 30%)', text: '#e8e9ec', accent: '#ff4da6', card: 'color-mix(in srgb, #13141a 80%, #ff4da6 20%)', surface: 'color-mix(in srgb, #111217 85%, #ff4da6 15%)' },
  'mind': { bg: 'color-mix(in srgb, #0f1014 70%, #00c2a0 30%)', text: '#e8e9ec', accent: '#00c2a0', card: 'color-mix(in srgb, #13141a 80%, #00c2a0 20%)', surface: 'color-mix(in srgb, #111217 85%, #00c2a0 15%)' },
  'hope': { bg: 'color-mix(in srgb, #dddddd 95%, #ffd700 5%)', text: '#000000', accent: '#df9f03', card: '#eeeeee', surface: '#ffffff' },
  'rage': { bg: 'color-mix(in srgb, #0f1014 70%, #a855f7 30%)', text: '#ff00ff', accent: '#00ffff', card: 'color-mix(in srgb, #13141a 85%, #a855f7 15%)', surface: 'color-mix(in srgb, #111217 85%, #a855f7 15%)' },
  'life': { bg: '#535353', text: '#ffffff', accent: '#043400', card: '#c6c6c6', surface: '#efefef' },
  'doom': { bg: '#000000', text: '#888888', accent: '#204020', card: '#555555', surface: '#888888' },
  'blood': { bg: '#ffffee', text: '#800000', accent: '#100068', card: '#f0dfd6', surface: '#f0dfd6' },
  'void': { bg: 'color-mix(in srgb, #0f1014 70%, #4f46e5 30%)', text: '#ffffff', accent: '#4f46e5', card: 'color-mix(in srgb, #0f1014 70%, #4f46e5 30%)', surface: 'color-mix(in srgb, #0f1014 70%, #4f46e5 30%)' }
};

function getThemeColors(themeName) {
  return THEME_COLORS[themeName] || THEME_COLORS['space'];
}

const hexToRgb = (hex) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 0, g: 0, b: 0 };
};

// Parses a hex colour or a color-mix(in srgb, ...) of two of them.
const parseColor = (colorStr) => {
  if (colorStr.startsWith('color-mix')) {
    const match = colorStr.match(/color-mix\(in srgb,\s*([#\w]+)\s+([\d.]+)%,\s*([#\w]+)\s+([\d.]+)%\)/);
    if (match) {
      const [, color1, percent1, color2, percent2] = match;
      const p1 = parseFloat(percent1) / 100;
      const p2 = parseFloat(percent2) / 100;
      const rgb1 = hexToRgb(color1);
      const rgb2 = hexToRgb(color2);
      return {
        r: Math.round(rgb1.r * p1 + rgb2.r * p2),
        g: Math.round(rgb1.g * p1 + rgb2.g * p2),
        b: Math.round(rgb1.b * p1 + rgb2.b * p2)
      };
    }
  }
  return hexToRgb(colorStr);
};

// The colour a factor of the way from color1 to color2 (0 is color1, 1 is color2).
function interpolateColor(color1, color2, factor) {
  const c1 = parseColor(color1);
  const c2 = parseColor(color2);
  const r = Math.round(c1.r + (c2.r - c1.r) * factor);
  const g = Math.round(c1.g + (c2.g - c1.g) * factor);
  const b = Math.round(c1.b + (c2.b - c1.b) * factor);
  return `rgb(${r}, ${g}, ${b})`;
}

// How far down the page the reader is, from 0 (top) to 1 (bottom).
function scrollFraction() {
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  return docHeight > 0 ? Math.min(Math.max(window.scrollY / docHeight, 0), 1) : 0;
}

// Runs fn now, and again at most once per animation frame while the page scrolls.
function onScrollFrame(fn) {
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      ticking = false;
      fn();
    });
  }, { passive: true });
  fn();
}

// data-theme is `to` from the point `at` down the page, and `from` above it.
function switchThemeAt(percent, from, to, at) {
  const theme = percent >= at ? to : from;
  if (currentTheme() === theme) return;
  setTransition('smooth');
  setTheme(theme);
}

// Blends the colours of the two themes as the reader scrolls. The blend is eased over the middle of the page.
export function setupScrollTransition(fromTheme, toTheme) {
  setTheme(fromTheme);

  const fromColors = getThemeColors(fromTheme);
  const toColors = getThemeColors(toTheme);

  onScrollFrame(() => {
    const percent = scrollFraction();

    // Define gradient zone (80% of scroll range)
    const gradientZoneSize = 0.8;
    const gradientStart = 0.1; // Start gradient at 10% scroll
    const gradientEnd = gradientStart + gradientZoneSize; // End at 90% scroll

    let colorFactor = 0;

    if (percent <= gradientStart) {
      // Before gradient zone - use original theme
      colorFactor = 0;
    } else if (percent >= gradientEnd) {
      // After gradient zone - use target theme
      colorFactor = 1;
    } else {
      // Inside gradient zone - interpolate
      colorFactor = (percent - gradientStart) / gradientZoneSize;
    }

    // Apply smooth easing to the color transition
    const easedFactor = colorFactor < 0.5
      ? 2 * colorFactor * colorFactor
      : 1 - Math.pow(-2 * colorFactor + 2, 2) / 2;

    // Interpolate colors
    const currentBg = interpolateColor(fromColors.bg, toColors.bg, easedFactor);
    const currentText = interpolateColor(fromColors.text, toColors.text, easedFactor);
    const currentAccent = interpolateColor(fromColors.accent, toColors.accent, easedFactor);
    const currentCard = interpolateColor(fromColors.card, toColors.card, easedFactor);
    const currentSurface = interpolateColor(fromColors.surface, toColors.surface, easedFactor);

    // Apply colors to CSS variables (both dynamic and base variables)
    document.documentElement.style.setProperty('--bg-color', currentBg);
    document.documentElement.style.setProperty('--text-color', currentText);
    document.documentElement.style.setProperty('--accent-color', currentAccent);
    document.documentElement.style.setProperty('--panel-bg', currentCard);

    // Also update the base CSS variables for full element coverage
    document.documentElement.style.setProperty('--bg', currentBg);
    document.documentElement.style.setProperty('--text', currentText);
    document.documentElement.style.setProperty('--accent', currentAccent);
    document.documentElement.style.setProperty('--card', currentCard);
    document.documentElement.style.setProperty('--surface', currentSurface);

    switchThemeAt(percent, fromTheme, toTheme, 0.5);
  });
}

// A gradient crawls up from the bottom of the window as the reader scrolls, from one theme to the other.
export function setupCrawlTransition(fromTheme, toTheme) {
  setTheme(fromTheme);

  const fromColors = getThemeColors(fromTheme);
  const toColors = getThemeColors(toTheme);

  onScrollFrame(() => {
    const percent = scrollFraction();

    // The gradient is two windows tall
    const viewportHeight = window.innerHeight;
    const gradientZone = viewportHeight * 2;

    // Calculate where the crawl line is (in pixels from bottom of viewport)
    // At 0% scroll: crawl line is below viewport
    // At 50% scroll: crawl line is at top of viewport (2x speed)
    // Multiply by 2 to make it crawl 2x faster than scroll
    const crawlLineFromBottom = (percent * 1.25) * (viewportHeight + gradientZone) - gradientZone;

    // Convert to position from top
    const crawlLineFromTop = viewportHeight - crawlLineFromBottom;

    // Helper to create gradient for a color pair
    const createCrawlGradient = (fromColor, toColor) => {
      // Top of gradient zone (in pixels from top)
      const gradientTop = crawlLineFromTop - gradientZone;
      // Bottom of gradient zone (in pixels from top)
      const gradientBottom = crawlLineFromTop;

      const gradientStops = [];

      // Above gradient: old theme
      if (gradientTop > 0) {
        gradientStops.push(`${fromColor} 0px`);
        gradientStops.push(`${fromColor} ${gradientTop}px`);
      }

      // Gradient zone: interpolate
      const numSteps = 10;
      for (let i = 0; i <= numSteps; i++) {
        const factor = i / numSteps;
        const position = gradientTop + (gradientZone * factor);

        if (position >= 0 && position <= viewportHeight) {
          // Apply quadratic easing (x²) to the transition factor
          // This makes the old theme dominant until about 70% through the gradient
          // then quickly transitions to the new theme
          const easedFactor = factor * factor;
          const color = interpolateColor(fromColor, toColor, easedFactor);
          gradientStops.push(`${color} ${position}px`);
        }
      }

      // Below gradient: new theme
      if (gradientBottom < viewportHeight) {
        gradientStops.push(`${toColor} ${Math.max(0, gradientBottom)}px`);
        gradientStops.push(`${toColor} ${viewportHeight}px`);
      } else if (gradientStops.length === 0) {
        // Fully transitioned
        gradientStops.push(`${toColor} 0px`);
        gradientStops.push(`${toColor} ${viewportHeight}px`);
      }

      return `linear-gradient(to bottom, ${gradientStops.join(', ')})`;
    };

    // Apply gradients to all color properties
    const bgGradient = createCrawlGradient(fromColors.bg, toColors.bg);
    const cardGradient = createCrawlGradient(fromColors.card, toColors.card);
    const surfaceGradient = createCrawlGradient(fromColors.surface, toColors.surface);

    // Apply to CSS variables as gradients with fixed attachment
    // This makes the gradient position relative to viewport, not each element
    document.documentElement.style.setProperty('--bg', bgGradient);
    document.documentElement.style.setProperty('--card', cardGradient);
    document.documentElement.style.setProperty('--surface', surfaceGradient);

    // Set background attachment to fixed for unified gradient effect
    document.body.style.backgroundAttachment = 'fixed';
    document.body.style.backgroundSize = '100% 100vh';

    // Apply to all card and surface elements
    const cards = document.querySelectorAll('.mspa-card, [style*="var(--card)"]');
    cards.forEach(el => {
      el.style.backgroundAttachment = 'fixed';
      el.style.backgroundSize = '100% 100vh';
    });

    const surfaces = document.querySelectorAll('.panel, .mspa-nav, [style*="var(--surface)"]');
    surfaces.forEach(el => {
      el.style.backgroundAttachment = 'fixed';
      el.style.backgroundSize = '100% 100vh';
    });

    // For text and accent, use average color since they can't be gradients
    const avgTransition = Math.min(Math.max(percent, 0), 1);
    const currentText = interpolateColor(fromColors.text, toColors.text, avgTransition);
    const currentAccent = interpolateColor(fromColors.accent, toColors.accent, avgTransition);

    document.documentElement.style.setProperty('--text', currentText);
    document.documentElement.style.setProperty('--accent', currentAccent);

    switchThemeAt(percent, fromTheme, toTheme, 0.8);
  });
}
