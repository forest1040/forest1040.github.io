import rm from '../data/researchmap.json';

// Talks and media coverage not (yet) in researchmap; merged into the lists below by date.
export type Item = { title: string; date?: string; url?: string; venue?: string; authors?: string[]; extra?: { href: string; label: string }[] };
const TALKS_EXTRA: Item[] = [
  {
    title: 'オープンソースで研究開発！OQTOPUSを使った量子コンピュータのクラウド化とDevOpsの取り組み',
    date: '2025-06-04',
    url: 'https://www.sbbit.jp/eventinfo/83642',
    venue: 'ビジネス+IT「マルチクラウド時代のIT運用最適化 2025 夏」特別講演（オンライン）',
    extra: [{ href: 'https://www.sbbit.jp/movie/sp/15393', label: '講演動画（会員限定）' }],
  },
];
const MEDIA_EXTRA: Item[] = [
  {
    title: 'Qubitcoreと阪大、イオントラップ型量子コンピュータのクラウド基盤で共同研究',
    date: '2026-09',
    url: 'https://news.dellows.jp/106155/',
    venue: 'Dellows News',
  },
  {
    title: '阪大など、量子コンピュータの利用待ち時間を減らす新機能を開発',
    date: '2026-06-15',
    url: 'https://news.mynavi.jp/techplus/article/20260615-4581444/',
    venue: 'マイナビニュース TECH+',
  },
];
const byDateDesc = (a: { date?: string }, b: { date?: string }) => (b.date ?? '').localeCompare(a.date ?? '');
export const talks: Item[] = [...(rm.presentations as Item[]), ...TALKS_EXTRA].sort(byDateDesc);
export const media: Item[] = [...(rm.misc as Item[]), ...MEDIA_EXTRA].sort(byDateDesc);

// Talks with slides on this site, keyed by talk title.
export const SLIDES: Record<string, string> = {
  '量子コンピュータとは？ ～基礎から未来の技術まで～': '/works/quantum-computing-intro-slides/',
  '量子コンピュータの量子回路シミュレータと量子機械学習ライブラリによるプログラミング入門': '/works/quantum-programming-qml-slides/',
};
