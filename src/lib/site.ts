export const SITE = {
  name: 'QNOTQ Lab',
  tagline: 'Not Only Quantum.',
  description: 'Notes, experiments, books, essays, and questionable ideas.',
  descriptionJa: '量子、AI、計算機科学、数学、そして余計な実験。',
  url: 'https://forest1040.github.io',
  author: {
    name: 'Toshio Mori',
    handle: 'forest1040',
    display: 'Toshio Mori / forest1040',
    github: 'https://github.com/forest1040',
    x: 'https://x.com/forest1040',
  },
  locale: 'ja_JP',
} as const;

export const NAV = [
  { href: '/books/', label: 'Books' },
  { href: '/works/', label: 'Works' },
  { href: '/essays/', label: 'Essays' },
  { href: '/toys/', label: 'Toys' },
  { href: '/about/', label: 'About' },
] as const;
