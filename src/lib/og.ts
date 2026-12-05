import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

// Build-time only. Fonts come from @expo-google-fonts/noto-sans-jp (TTF, full Japanese glyph set).
const fontDir = path.resolve('node_modules/@expo-google-fonts/noto-sans-jp');
const fonts = [
  { name: 'Noto Sans JP', weight: 400 as const, data: fs.readFileSync(path.join(fontDir, '400Regular/NotoSansJP_400Regular.ttf')) },
  { name: 'Noto Sans JP', weight: 700 as const, data: fs.readFileSync(path.join(fontDir, '700Bold/NotoSansJP_700Bold.ttf')) },
];
const logo = `data:image/png;base64,${fs.readFileSync(path.resolve('public/logo/qnotq-mark-640.png')).toString('base64')}`;

type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown, extra: Record<string, unknown> = {}): Node => ({
  type,
  props: { style, children, ...extra },
});

export interface OgInput {
  /** e.g. "NOTE", "LAB + BOOK" */
  kicker: string;
  title: string;
  byline?: string;
}

export async function renderOg({ kicker, title, byline = 'forest1040' }: OgInput): Promise<Uint8Array> {
  const titleSize = title.length > 40 ? 52 : title.length > 22 ? 64 : 80;

  const tree = h(
    'div',
    {
      width: 1200,
      height: 630,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      background: '#050923',
      color: '#F9F8FF',
      fontFamily: 'Noto Sans JP',
      padding: '64px 72px',
    },
    [
      h('div', { display: 'flex', fontSize: 28, letterSpacing: 6, color: '#a3a6c4' }, [
        h('span', { color: '#F9F8FF', fontWeight: 700 }, 'QNOTQ LAB'),
        h('span', { margin: '0 18px' }, '/'),
        h('span', { color: '#0B86F5', fontWeight: 700 }, kicker.toUpperCase()),
      ]),
      h('div', { display: 'flex', fontSize: titleSize, fontWeight: 700, lineHeight: 1.3, maxWidth: 1000 }, title),
      h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }, [
        h('div', { display: 'flex', flexDirection: 'column' }, [
          h('div', { display: 'flex', fontSize: 30, color: '#F9F8FF' }, byline),
          h('div', { display: 'flex', fontSize: 22, color: '#6f7399', marginTop: 6 }, 'Not Only Quantum.'),
        ]),
        h('img', { width: 280, height: 134 }, undefined, { src: logo, width: 280, height: 134 }),
      ]),
    ],
  );

  const svg = await satori(tree as never, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
