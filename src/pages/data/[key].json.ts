import type { APIRoute, GetStaticPaths } from 'astro';
import { indicators } from '../../lib/data';

/** One small JSON file per indicator, loaded on demand by the explorer. */
export const getStaticPaths: GetStaticPaths = () => Object.keys(indicators).map((key) => ({ params: { key } }));

export const GET: APIRoute = ({ params }) => {
  const { source, sourceUrl, api, ...ind } = indicators[params.key!];
  return new Response(JSON.stringify(ind), { headers: { 'content-type': 'application/json; charset=utf-8' } });
};
