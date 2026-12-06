export const SITE = {
  name: 'QNOTQ Lab',
  tagline: 'Not Only Quantum.',
  description: 'Notes, experiments, books, essays, and questionable ideas.',
  /** Used for the top page title / meta description (search results). */
  homeTitle: 'QNOTQ Lab — Toshio Mori | Quantum Computing, Systems & Software',
  homeDescription:
    'QNOTQ Lab is the personal research room of Toshio Mori (forest1040), a place for tinkering with quantum computing, FTQC, quantum software and systems, simulation, compilers, verification, and local LLM inference. Published early, revised in public.',
  descriptionJa: '量子、AI、計算機科学、数学、そして余計な実験。',
  url: 'https://forest1040.github.io',
  author: {
    name: 'Toshio Mori',
    handle: 'forest1040',
    display: 'Toshio Mori / forest1040',
    github: 'https://github.com/forest1040',
    x: 'https://x.com/forest1040',
    email: 'forest1040@gmail.com',
  },
  locale: 'ja_JP',
} as const;

export const NAV = [
  { href: '/books/', label: 'Books' },
  { href: '/labs/', label: 'Labs' },
  { href: '/works/', label: 'Works' },
  { href: '/essays/', label: 'Essays' },
  { href: '/toys/', label: 'Toys' },
  { href: '/media/', label: 'Media' },
  { href: '/plan/', label: 'Plan' },
  { href: '/about/', label: 'About' },
] as const;

/**
 * Cache-busting version for files in public/ (logo, favicon, OG images), which have no hash in their names.
 * On GitHub Actions it is the commit SHA, so every deploy gets a new ?v=. CSS/JS under /_astro/ are hashed by Astro already.
 */
export const ASSET_VERSION = (process.env.GITHUB_SHA ?? 'dev').slice(0, 7);
export const v = (path: string) => `${path}${path.includes('?') ? '&' : '?'}v=${ASSET_VERSION}`;
