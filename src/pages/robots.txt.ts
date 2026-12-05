import type { APIRoute } from 'astro';
import { u } from '../lib/paths';

export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\nDisallow: ${u('/admin/')}\nDisallow: ${u('/members/')}\n\nSitemap: ${new URL(u('/sitemap-index.xml'), site).href}\n`, { headers: { 'Content-Type': 'text/plain' } });
