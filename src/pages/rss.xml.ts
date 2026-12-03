import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';
import { site } from '../site';

export async function GET(context: APIContext) {
  const posts = (await getCollection('briefings', (p) => !p.data.draft)).sort((a, b) => +b.data.date - +a.data.date);
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return rss({
    title: `${site.name}: Briefings`,
    description: site.description,
    site: context.site!,
    items: posts.map((p) => ({ title: p.data.title, description: p.data.summary, pubDate: p.data.date, link: `${base}/briefings/${p.id}/`, categories: [p.data.type, ...p.data.tags] })),
  });
}
