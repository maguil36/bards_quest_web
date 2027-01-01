# Bards Quest

A static Astro site for a multimedia comic with YouTube embeds and HTML5 games.

## Develop
- npm install
- npm run dev

## Build
- npm run build
- SITE_URL=https://example.org npm run build also writes canonical links, the sitemap and the sitemap line in robots.txt.
- See docs/build-and-headers.md for the build steps, the security headers and the packages.

## Deploy
- Connect the repo to Cloudflare Pages (build command: npm run build; output: dist). Set SITE_URL in the build environment.
- Netlify reads public/_headers too.
- Any other host (Vercel included) needs the headers in public/_headers set in its own way.

