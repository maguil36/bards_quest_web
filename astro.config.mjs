import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import buildSteps from './tools/site/buildSteps.mjs';

export default defineConfig({
  // The site's public address, e.g. SITE_URL=https://example.com npm run build. Canonical links, the sitemap and the
  // sitemap line in robots.txt need it; without it they are left out.
  site: process.env.SITE_URL || undefined,
  output: 'static',
  integrations: [sitemap(), buildSteps()],
  // Scripts and styles always get their own hashed file, never inline: the security policy allows 'self' only.
  vite: { build: { assetsInlineLimit: 0 } },
});
