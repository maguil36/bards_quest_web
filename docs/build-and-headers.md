# Build, Headers and Deploy

The site is built with Astro into a static `dist/` folder. The folder is not in git: the host runs the build itself. Three files control what the build does and what the host sends: `astro.config.mjs`, `tools/site/buildSteps.mjs` and `public/_headers`.

---

## Build

`npm run build` runs `astro build`, then the steps in `tools/site/buildSteps.mjs`. The steps run in this order, on `dist/`:

1. **Prune.** Removes what only developers use: the game test and tool folders, the map checker scripts, the sylladex binary check, the Markdown files and `.DS_Store`.
2. **Join styles.** `public/styles.css` is a list of `@import` lines. The build joins the imported files into one `styles.css`. Every page that links it gets `?v=<hash>`, so the browser can keep it for good.
3. **Preload game modules.** The two game pages (`games/switch/index.html` and `games/black-king/index.html`) get a `<link rel="modulepreload">` for every module in their import graph, so the modules load at once. A module that is missing stops the build.
4. **Preload sprite code.** A page whose `data-page-theme` names a theme gets a `<link rel="modulepreload">` for the code of that theme's sprite (`src/scripts/*Sprite.js`), and of the sprite of its original theme, with the modules that code imports. A built file that is missing, or that is not unique, stops the build. The build log says how many pages got sprite code.
5. **Link pages directly.** Every page is a folder with an `index.html`, and a host answers `/map` with a redirect to `/map/`. The links between pages get the last slash, which saves that extra trip on every page turn.
6. **Allow inline scripts.** The hash of every inline script of every page goes into the Content-Security-Policy of `dist/_headers`, in place of the word `'inline-script-hashes'`. The build stops if that word is missing.

Astro copies `public/` into `dist/` first, so `public/_headers` becomes `dist/_headers`. Edit the files in `public/` and `src/`, never in `dist/`.

---

## SITE_URL

`astro.config.mjs` reads the public address of the site from the `SITE_URL` environment variable:

```bash
SITE_URL=https://example.org npm run build
```

With `SITE_URL` set, the build writes:
- canonical links on the pages that pass a `canonical` to the layout
- absolute Open Graph image addresses
- the sitemap (`sitemap-index.xml`, from `@astrojs/sitemap`)
- a `Sitemap:` line in the served robots.txt (written by `src/pages/robots.txt.js`)

Without `SITE_URL`, none of these are written. The build still works.

Set `SITE_URL` as an environment variable of the host's build, not in the code.

---

## Headers

`public/_headers` is read by Cloudflare Pages and by Netlify, and the build copies it to `dist/`. It sets:

| Header | Value |
|--------|-------|
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `SAMEORIGIN` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Strict-Transport-Security` | `max-age=31536000` |
| `Permissions-Policy` | camera, microphone, geolocation, payment, usb, serial, hid and midi are off |
| `Content-Security-Policy` | see below |

**Content-Security-Policy:**

- `default-src 'self'`
- `script-src 'self'` and the hashes of the inline scripts (filled in by the build)
- `style-src 'self' 'unsafe-inline'`
- `img-src 'self' data: blob:`
- `connect-src 'self' blob:`
- `frame-src 'self' https://www.youtube-nocookie.com`
- `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'self'`

The site's own scripts and styles are files of their own, not inline code. `astro.config.mjs` sets `assetsInlineLimit: 0` so Vite never inlines them. The inline code that remains is the boot script of `BaseLayout.astro`, and the JSON block of `#sprite-data`, which does not run.

**Cache-Control:**

| Path | Value |
|------|-------|
| `/_astro/*` and `/styles.css` | `public, max-age=31536000, immutable` (the address changes when the file does) |
| Images, audio and fonts of the site and of both games | `public, max-age=86400, stale-while-revalidate=604800` |
| Pages, scripts and game modules | no `Cache-Control`. The host's default applies, so the browser asks again each time the file has changed. |

Set each header in one rule only. When two rules match a path, the host joins them.

### Adding an outside address

A new script, picture, frame or connection from another host must be allowed in `public/_headers`:

- a script from another host: add it to `script-src`
- a picture: add it to `img-src`
- an embedded frame: add it to `frame-src`
- a fetch, WebSocket or similar: add it to `connect-src`

Inline scripts need nothing. The build adds their hashes, so a new inline script is allowed as soon as it is built. Pages, scripts and pictures from this site (`'self'`) need nothing either.

For another host (not Cloudflare Pages or Netlify), set the same headers in that host's own way. The build still writes the hashes into `dist/_headers`, so copy the `Content-Security-Policy` line from `dist/_headers` after a build.

---

## Packages

The packages are in `package.json` and `package-lock.json`. The site depends on `astro` (7.5.8 in the lock file) and `@astrojs/sitemap`, and dev-depends on `typescript`. `engines` in `package.json` names the oldest Node version that works, which is the one `astro` asks for; `npm run build` on an older Node stops. Set the same version or newer on the host.

### Updating

1. `npm outdated` lists the packages with a newer version.
2. `npm update` moves each package to the newest version inside the range in `package.json`. To move past a range, change the range in `package.json`, then run `npm install`.
3. Commit `package.json` and `package-lock.json` together.
4. Run `npm run build`, then the tests named in `CLAUDE.md`.

### Security audit

`npm audit` lists the known vulnerabilities of the installed packages. Read the list before fixing. `npm audit fix` can change versions, and `npm audit fix --force` can change major versions, so check the result with `npm run build` after either.

### The `overrides` in package.json

```json
"overrides": {
  "css-select": "^7.0.0",
  "css-what": "^8.1.0",
  "domutils": "^4.2.0"
}
```

`svgo` is a dependency of `astro`. It needs repaired versions of `css-select`, `css-what` and `domutils`, and these overrides give them to it. Remove an override when `svgo` asks for those versions itself. To check, remove the override, run `npm install`, then `npm ls css-select css-what domutils`. If each shows one version that `svgo` accepts, the override can go.
