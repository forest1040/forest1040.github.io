import { getCollection, type CollectionEntry } from 'astro:content';

export type Section = 'books' | 'labs' | 'works' | 'essays' | 'toys';
export type Entry = CollectionEntry<Section>;

export const SECTIONS: Record<Section, { title: string; lead: string }> = {
  books: {
    title: 'Books',
    lead: '書いた本。PDF で無料公開し、公開しながら直していく Living Documents。',
  },
  labs: {
    title: 'Labs',
    lead: '動いているソフトウェアと、その改造。OSS への参加や上流への PR も含む。',
  },
  works: {
    title: 'Works',
    lead: 'Technical notes and slides. 技術ノートと講演資料。',
  },
  essays: {
    title: 'Essays',
    lead: '技術エッセイ、風刺、ジョーク。X に流れた文章の原本もここに置く。',
  },
  toys: {
    title: 'Toys',
    lead: 'ハック、デモ、小さなプログラム、妙な実験。失敗作や試作品も含む。',
  },
};

export const TYPE_LABEL: Record<string, string> = {
  book: 'Book',
  lab: 'Lab',
  note: 'Technical Note',
  guide: 'Guide',
  slides: 'Slides',
  essay: 'Essay',
  toy: 'Toy',
};

export const STATUS_NOTE: Record<string, string> = {
  idea: 'まだアイデアの段階',
  experimental: '実験中。壊れていても気にしない',
  beta: 'Perpetual beta: 公開した状態で改善し続けている',
  stable: 'ひとまず安定',
  archived: '更新終了',
};

const visible = (e: Entry) => import.meta.env.DEV || !e.data.draft;
// Dates carry no time of day, so break same-day ties: an update to an existing entry first,
// then by id descending (so series episodes -16, -15, ... come newest first).
const byDate = (a: Entry, b: Entry) =>
  (b.data.updated ?? b.data.published).valueOf() - (a.data.updated ?? a.data.published).valueOf() ||
  Number(!!b.data.updated) - Number(!!a.data.updated) ||
  b.id.localeCompare(a.id, undefined, { numeric: true });

export async function getSection(section: Section): Promise<Entry[]> {
  return (await getCollection(section, visible)).sort(byDate);
}

export async function getAll(): Promise<Entry[]> {
  const all = await Promise.all((['books', 'labs', 'works', 'essays', 'toys'] as const).map(getSection));
  return all.flat().sort(byDate);
}

/** Top-page picks, in rank order (featured: 1, 2, 3 ... then featured: true). */
export const featuredRank = (e: Entry) =>
  typeof e.data.featured === 'number' ? e.data.featured : e.data.featured ? 1e6 : Infinity;

export const entryUrl = (e: Entry) => `/${e.collection}/${e.id}/`;
export const ogUrl = (e: Entry) => `/og/${e.collection}/${e.id}.png`;

export const SERIES: Record<string, string> = {
  'ai-shindanshitsu': 'AI診断室',
  'ai-2027': 'AIの行方 2027',
};

export const typeLabel = (e: Entry) =>
  e.data.series ? `${SERIES[e.data.series] ?? e.data.series}` : e.data.type.map((t) => TYPE_LABEL[t] ?? t).join(' + ');

/** Tab keys of an entry in a section index: its series if it has one, otherwise its types. */
export const tabKeys = (e: Entry): string[] => (e.data.series ? [e.data.series] : e.data.type);

// Dates may carry a time of day (e.g. 2026-12-09T23:40+09:00) to order same-day entries;
// always show the calendar date in Japan time, whatever the build machine's zone.
export const formatDate = (d: Date) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(d);
