import type { APIRoute, GetStaticPaths } from 'astro';
import { getAll, typeLabel } from '../../lib/content';
import { renderOg, type OgInput } from '../../lib/og';
import { SITE } from '../../lib/site';

export const getStaticPaths = (async () => {
  const fixed: { slug: string; og: OgInput }[] = [
    { slug: 'default', og: { kicker: 'Not Only Quantum', title: 'Notes, experiments, books, essays, and questionable ideas.' } },
    { slug: 'plan', og: { kicker: 'Plan', title: 'FTQC を作りたい。そして全体を最適化したい' } },
    { slug: 'media', og: { kicker: 'Media', title: '取材・講演・執筆のご依頼を募集しています' } },
    { slug: 'labs', og: { kicker: 'Labs', title: '動いているソフトウェアと、その改造' } },
    { slug: 'books', og: { kicker: 'Books', title: '書いた本。公開しながら直していく' } },
    { slug: 'works', og: { kicker: 'Works', title: 'Books, labs, notes, and guides' } },
    { slug: 'essays', og: { kicker: 'Essays', title: '技術エッセイ、風刺、ジョーク' } },
    { slug: 'toys', og: { kicker: 'Toys', title: 'ハック、デモ、妙な実験' } },
    { slug: 'about', og: { kicker: 'About', title: 'About QNOTQ Lab', byline: SITE.author.display } },
    { slug: 'research', og: { kicker: 'Research', title: 'Awards, books, software, papers, talks', byline: SITE.author.display } },
    { slug: 'the-cycle', og: { kicker: 'About', title: 'The Cycle: Q → X → Q†' } },
  ];
  const entries = (await getAll()).map((e) => ({
    slug: `${e.collection}/${e.id}`,
    og: { kicker: typeLabel(e), title: e.data.title, byline: e.data.author.includes('forest1040') ? 'forest1040' : e.data.author },
  }));
  return [...fixed, ...entries].map(({ slug, og }) => ({ params: { slug }, props: { og } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const png = await renderOg((props as { og: OgInput }).og);
  return new Response(png as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
