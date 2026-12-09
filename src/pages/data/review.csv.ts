import type { APIRoute } from 'astro';
import review from '../../data/generated/review.json';

/** The latest source review as a spreadsheet: one row per figure behind each finding. */
const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const LEVEL: Record<string, string> = { flag: 'Flag', note: 'Note', ok: 'Passed' };

export const GET: APIRoute = () => {
  const r = review as unknown as { checkedAt: string; checks: { level: string; group: string; title: string; detail: string; items: string[] }[] };
  const lines = ['reviewed_on,result,area,finding,explanation,figure'];
  for (const c of r.checks) {
    const head = [r.checkedAt.slice(0, 10), LEVEL[c.level] ?? c.level, q(c.group), q(c.title), q(c.detail)];
    if (!c.items.length) lines.push([...head, ''].join(','));
    for (const item of c.items) lines.push([...head, q(item)].join(','));
  }
  // The leading mark lets Excel read accented names such as São Tomé correctly.
  return new Response('\uFEFF' + lines.join('\n') + '\n', { headers: { 'content-type': 'text/csv; charset=utf-8' } });
};
