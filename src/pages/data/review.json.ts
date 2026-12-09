import type { APIRoute } from 'astro';
import review from '../../data/generated/review.json';

/** The latest source review, as published on /sources/. */
export const GET: APIRoute = () => {
  const { memory: _memory, ...open } = review as Record<string, unknown>;
  return new Response(JSON.stringify({ about: 'Weekly source review of the Africa Public Health Task Force. Levels: flag (a person should look), note (known, worth watching), ok (passed).', ...open }), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
