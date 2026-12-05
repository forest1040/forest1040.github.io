import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getAll, entryUrl, typeLabel } from '../lib/content';
import { SITE } from '../lib/site';

export async function GET(context: APIContext) {
  const entries = await getAll();
  return rss({
    title: SITE.name,
    description: `${SITE.tagline} ${SITE.description}`,
    site: context.site!,
    trailingSlash: true,
    items: entries.map((e) => ({
      title: e.data.title,
      description: e.data.description,
      link: entryUrl(e),
      pubDate: e.data.published,
      categories: [typeLabel(e), ...e.data.tags],
    })),
    customData: '<language>ja</language>',
  });
}
