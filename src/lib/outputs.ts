import { getCollection } from 'astro:content';

/** One row in the research register: anything the task force or a member has put out. */
export interface Output {
  title: string;
  href: string;
  external: boolean;
  category: 'Publication' | 'Briefing' | 'Model' | 'Software' | 'Data and files' | 'Project';
  type: string;
  date: Date;
  updated?: Date;
  members: string[];
  authorLine: string;
  venue?: string;
  status?: string;
  doi?: string;
  summary?: string;
  taskForce: boolean;
  /** False when no real date is recorded, so pages do not print one. */
  dated?: boolean;
}

export async function allOutputs(): Promise<Output[]> {
  const people = await getCollection('people');
  const name = (id: string) => people.find((p) => p.id === id)?.data.name ?? id;
  const line = (ids: string[]) => ids.map(name).join(', ');
  const out: Output[] = [];
  for (const p of await getCollection('publications', (x) => !x.data.draft))
    out.push({ title: p.data.title, href: p.data.doi ? `https://doi.org/${p.data.doi}` : p.data.url ?? p.data.file ?? '', external: Boolean(p.data.doi || p.data.url), category: 'Publication', type: p.data.type, date: p.data.date, members: p.data.members, authorLine: p.data.authorLine, venue: p.data.venue, status: p.data.status, doi: p.data.doi, summary: p.body?.trim(), taskForce: p.data.taskForce });
  for (const b of await getCollection('briefings', (x) => !x.data.draft))
    out.push({ title: b.data.title, href: `/briefings/${b.id}/`, external: false, category: 'Briefing', type: b.data.type, date: b.data.date, updated: b.data.updated, members: b.data.authors, authorLine: line(b.data.authors), venue: 'APHTF Briefings', summary: b.data.summary, taskForce: true });
  for (const m of await getCollection('models'))
    out.push({ title: m.data.title, href: `/models/${m.id}/`, external: false, category: 'Model', type: `Interactive model, v${m.data.version}`, date: m.data.updated, members: m.data.authors, authorLine: line(m.data.authors), venue: 'APHTF Model Lab', status: m.data.status, summary: m.data.summary, taskForce: true });
  for (const s of await getCollection('software'))
    out.push({ title: s.data.name, href: `/software/#${s.id}`, external: false, category: 'Software', type: s.data.category, date: s.data.updated ?? new Date('2026-12-01'), dated: Boolean(s.data.updated), members: [], authorLine: 'Digital Health Engineering group', status: s.data.stage, summary: s.data.summary, taskForce: true });
  for (const l of await getCollection('library'))
    out.push({ title: l.data.title, href: l.data.file ?? l.data.url ?? '/library/', external: Boolean(!l.data.file && l.data.url), category: 'Data and files', type: l.data.kind, date: l.data.date, updated: l.data.updated, members: l.data.authors, authorLine: line(l.data.authors), venue: 'APHTF Library', summary: l.data.description, taskForce: true });
  return out.sort((a, b) => +b.date - +a.date);
}
