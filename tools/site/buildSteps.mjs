// buildSteps.mjs: an Astro integration that finishes the built site (astro.config.mjs). In order:
// 1. prune: leaves out what only developers use (the games' tests, tool pages, map checkers, notes).
// 2. joinStyles: public/styles.css is a list of @imports; the built one is a single file. Every page that links it gets
//    ?v=<hash>, so browsers may keep it for good (public/_headers).
// 3. preloadModules: the games load hundreds of small modules, each found only when the one before it has arrived. Their
//    pages get a <link rel="modulepreload"> for every module, so they all load at once. A missing module stops the build.
// 4. preloadSprites: each aspect's code is its own file (src/scripts/*Sprite.js). A page gets a <link rel="modulepreload">
//    for the code of its own theme and its original theme, so the sprite is ready when the page draws it. A file that is
//    missing or not unique stops the build.
// 5. linkPagesDirectly: a page is a folder with an index.html, and a host answers /map with a redirect to /map/. The links
//    between pages get that last slash, which saves the extra trip on every page turn.
// 6. allowInlineScripts: puts the hash of every inline script into the Content-Security-Policy, in place of the word
//    'inline-script-hashes' in public/_headers, so those scripts run and no others do.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEV_ONLY = [
  'games/black-king/tests', 'games/black-king/tools', 'games/black-king/audio/make-dummies.mjs', 'placeholder/README.txt',
  'games/switch/debug/sylladex-kit-preview.html', 'games/switch/debug/sylladexKitPreview.js',
  /^games\/switch\/map\/checkMap\w*\.mjs$/, 'games/switch/map/sylladex/checkBinaryModus.mjs', /\.md$/, /(^|\/)\.DS_Store$/
];
const GAME_PAGES = ['games/switch/index.html', 'games/black-king/index.html'];

const read = (file) => fs.readFileSync(file, 'utf8');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const full = path.join(dir, e.name);
  return e.isDirectory() ? walk(full) : [full];
});

function prune(dist) {
  for (const file of walk(dist)) {
    const rel = path.relative(dist, file).split(path.sep).join('/');
    if (DEV_ONLY.some((d) => (typeof d === 'string' ? rel === d || rel.startsWith(d + '/') : d.test(rel)))) fs.rmSync(file);
  }
}

function joinStyles(dist, pages) {
  const index = path.join(dist, 'styles.css');
  const parts = [...read(index).matchAll(/@import url\("([^"]+)"\);/g)].map((m) => m[1]);
  const css = parts.map((part) => {
    const text = read(path.join(dist, part)).replace(/\/\*[\s\S]*?\*\//g, '');
    const relative = /url\((?!\s*['"]?(?:data:|\/|#))[^)]*\)/.exec(text);
    if (relative) throw new Error(`${part}: ${relative[0]} is a relative address; styles.css needs it to start with /`);
    return text.replace(/^\s+|\s+$/gm, '').replace(/\n{2,}/g, '\n');
  }).join('\n');
  fs.writeFileSync(index, css);
  fs.rmSync(path.join(dist, 'styles'), { recursive: true });
  const version = createHash('sha256').update(css).digest('hex').slice(0, 10);
  for (const page of pages) {
    const html = read(page);
    const linked = html.replace(/(href="[./]*\/styles\.css)"/g, `$1?v=${version}"`);
    if (linked !== html) fs.writeFileSync(page, linked);
  }
  return parts.length;
}

// The module and everything it imports, each once, the importing one first.
function moduleGraph(file, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  const source = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of source.matchAll(/(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?["']([^"']+)["']/g)) {
    const next = path.resolve(path.dirname(file), m[1]);
    if (!fs.existsSync(next)) throw new Error(`${file} imports ${m[1]}, which is not there`);
    moduleGraph(next, seen);
  }
  return seen;
}

function preloadModules(dist) {
  return GAME_PAGES.map((name) => {
    const page = path.join(dist, name), dir = path.dirname(page), html = read(page);
    const modules = new Set();
    for (const m of html.matchAll(/<script type="module" src="([^"]+)"/g)) moduleGraph(path.resolve(dir, m[1]), modules);
    const links = [...modules].map((f) => `<link rel="modulepreload" href="${path.relative(dir, f).split(path.sep).join('/')}">`);
    fs.writeFileSync(page, html.replace('</head>', `${links.join('\n')}\n</head>`));
    return modules.size;
  });
}

// The code of each theme's sprite (src/scripts/*Sprite.js), by the name of its built file.
const SPRITE_CODE = { time: 'clockSprite', breath: 'breathSprite', life: 'healthSprite', blood: 'gristSprite', rage: 'strifeSprite', doom: 'sylladexSprite' };
const ENTITIES = { quot: '"', '#34': '"', '#39': "'", amp: '&', lt: '<', gt: '>' };

function preloadSprites(dist, pages) {
  const assets = path.join(dist, '_astro');
  const built = fs.readdirSync(assets);
  const file = {};
  for (const [theme, name] of Object.entries(SPRITE_CODE)) {
    const found = built.filter((f) => new RegExp(`^${name}\\.[^.]+\\.js$`).test(f));
    if (found.length !== 1) throw new Error(`${name}: expected one built file in _astro, found ${found.length}`);
    file[theme] = path.join(assets, found[0]);
  }
  let count = 0;
  for (const page of pages) {
    const html = read(page);
    const attr = /\sdata-page-theme="([^"]*)"/.exec(html);
    if (!attr) continue;
    let config;
    try {
      config = JSON.parse(attr[1].replace(/&(quot|#34|#39|amp|lt|gt);/g, (all, name) => ENTITIES[name]));
    } catch (e) {
      throw new Error(`${page}: data-page-theme is not JSON`);
    }
    const modules = new Set();
    for (const theme of new Set([config.theme, config.originalTheme])) {
      if (Object.hasOwn(file, theme)) moduleGraph(file[theme], modules);
    }
    if (modules.size === 0) continue;
    const links = [...modules].map((f) => `<link rel="modulepreload" href="/${path.relative(dist, f).split(path.sep).join('/')}">`);
    fs.writeFileSync(page, html.replace('</head>', `${links.join('\n')}\n</head>`));
    count++;
  }
  return count;
}

function linkPagesDirectly(dist, pages) {
  const isPage = new Map();
  const needsSlash = (address) => {
    if (!isPage.has(address)) isPage.set(address, fs.existsSync(path.join(dist, address, 'index.html')));
    return isPage.get(address);
  };
  for (const page of pages) {
    const html = read(page);
    const direct = html.replace(/(\s(?:href|data-next)=")(\/[^"?#]*[^"?#/])(?=["?#])/g, (all, start, address) => (needsSlash(address) ? `${start}${address}/` : all));
    if (direct !== html) fs.writeFileSync(page, direct);
  }
}

function allowInlineScripts(dist, pages) {
  const hashes = new Set();
  for (const page of pages) {
    for (const [, attrs, code] of read(page).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (/\bsrc=|type="application\/(ld\+)?json"/.test(attrs) || !code) continue;
      hashes.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`);
    }
  }
  const file = path.join(dist, '_headers'), headers = read(file);
  if (!headers.includes("'inline-script-hashes'")) throw new Error("public/_headers has no 'inline-script-hashes' in its Content-Security-Policy");
  fs.writeFileSync(file, headers.replace("'inline-script-hashes'", [...hashes].join(' ')));
  return hashes.size;
}

export default function buildSteps() {
  return {
    name: 'bards-quest-build-steps',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        prune(dist);
        const pages = walk(dist).filter((f) => f.endsWith('.html'));
        const styles = joinStyles(dist, pages);
        const modules = preloadModules(dist);
        const sprites = preloadSprites(dist, pages);
        linkPagesDirectly(dist, pages);
        const scripts = allowInlineScripts(dist, pages);
        logger.info(`${styles} style sheets joined, ${modules.join(' + ')} game modules preloaded, ${sprites} pages with sprite code preloaded, ${scripts} inline scripts allowed`);
      }
    }
  };
}
