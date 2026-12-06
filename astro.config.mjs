// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://forest1040.github.io',
  trailingSlash: 'always',
  integrations: [mdx(), sitemap({ filter: (page) => !/\/works\/(oqtopus|oqtopus-openqarp|ds4-metal)\/$/.test(page) })],
  // Labs moved out of Works (2026-12): keep the old URLs working.
  redirects: {
    '/works/oqtopus/': '/labs/oqtopus/',
    '/works/oqtopus-openqarp/': '/labs/oqtopus-openqarp/',
    '/works/ds4-metal/': '/labs/ds4-metal/',
  },
  markdown: {
    shikiConfig: { theme: 'github-dark-dimmed' },
  },
});
