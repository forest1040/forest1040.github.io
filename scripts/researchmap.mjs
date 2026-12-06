#!/usr/bin/env node
// Fetch public achievements from researchmap and write a normalized snapshot
// to src/data/researchmap.json. Run: npm run researchmap
import { writeFile } from 'node:fs/promises';

const ID = 'forest1040';
const API = `https://api.researchmap.jp/${ID}`;
const TYPES = ['awards', 'published_papers', 'misc', 'presentations', 'books_etc', 'works', 'research_projects'];

// Sources researchmap does not record (title prefix → URL).
const LINK_OVERRIDES = {
  'Auxiliary-field quantum Monte Carlo method with quantum selected configuration interaction':
    'https://arxiv.org/abs/2502.21081',
  'Taming Multi-Domain, -Fidelity Data': 'https://arxiv.org/abs/2412.13088',
};

const text = (v) => (v && typeof v === 'object' ? v.ja ?? v.en ?? '' : (v ?? '')).toString().trim();
const isUrl = (s) => /^https?:\/\//.test(s);
const people = (v) => {
  const list = v?.ja ?? v?.en ?? [];
  return list.map((p) => p.name).filter(Boolean);
};

const URL_RE = /https?:\/\/[^\s"'<>()（）「」、，,]+/g;

/** Every URL written anywhere in the item's text fields (not only fields that are a bare URL). */
function textUrls(item) {
  const found = [];
  const walk = (v, key) => {
    if (key === '@id' || key === '@reverse' || key === 'see_also') return;
    if (typeof v === 'string') found.push(...(v.match(URL_RE) ?? []));
    else if (Array.isArray(v)) v.forEach((x) => walk(x));
    else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, k));
  };
  walk(item);
  return [...new Set(found.map((u) => u.replace(/[.。]+$/, '')))];
}

function bestLink(item) {
  const see = item.see_also ?? [];
  for (const label of ['doi', 'url', 'arxiv', 'cinii_books']) {
    const hit = see.find((s) => s.label === label);
    if (hit) return hit['@id'].replace('arXiv:', '');
  }
  return textUrls(item)[0];
}

/** Strip Markdown links "[name](url)" and bare URLs out of a title. */
const cleanTitle = (s) => s.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1').trim();

/** "Title | Venue" → { title, venue } */
function splitTitle(raw) {
  const i = raw.lastIndexOf(' | ');
  return i > 0 ? { title: raw.slice(0, i).trim(), venue: raw.slice(i + 3).trim() } : { title: raw };
}

function normalize(type, it) {
  const rawTitle = text(
    it.paper_title ?? it.presentation_title ?? it.book_title ?? it.work_title ?? it.award_name ?? it.research_project_title,
  );
  const { title, venue: titleVenue } = splitTitle(cleanTitle(rawTitle));
  const venueRaw = text(it.publication_name ?? it.event ?? it.association ?? it.publisher);
  const venue = !isUrl(venueRaw) && venueRaw ? venueRaw : titleVenue;
  const authors = people(it.authors ?? it.presenters);
  return {
    title,
    date: it.publication_date ?? it.award_date ?? it.from_date ?? '',
    venue: venue || undefined,
    authors: authors.length ? authors : undefined,
    role: text(it.book_owner_range) || undefined,
    kind: it.work_type ?? undefined,
    url: (bestLink(it) ?? Object.entries(LINK_OVERRIDES).find(([k]) => title.startsWith(k))?.[1])?.replace(/[?&]previewpass=[^&]*/, ''),
    peerReviewed: it.referee === true || undefined,
    source: it['@id']?.replace('https://api.researchmap.jp/', 'https://researchmap.jp/').replace(/\?.*$/, ''),
  };
}

const out = { fetched: new Date().toISOString(), profile: `https://researchmap.jp/${ID}` };
for (const type of TYPES) {
  const res = await fetch(`${API}/${type}?limit=1000`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${type}: HTTP ${res.status}`);
  const json = await res.json();
  out[type] = (json.items ?? [])
    .map((it) => normalize(type, it))
    .sort((a, b) => b.date.localeCompare(a.date));
}
await writeFile(new URL('../src/data/researchmap.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log(TYPES.map((t) => `${t}: ${out[t].length}`).join(', '));
