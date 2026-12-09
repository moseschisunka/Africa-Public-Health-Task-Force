/**
 * Figures the task force has approved for release, copied at build time from
 * the `published/` folder of the private data repository (docs/PRIVATE-DATA.md).
 * When that repository is not connected, every lookup returns undefined and
 * pages simply leave the figure out.
 */
const files = import.meta.glob('../data/private/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

const byName = new Map(Object.entries(files).map(([path, data]) => [path.split('/').pop()!.replace(/\.json$/, ''), data]));

/** published('cholera-weekly') reads published/cholera-weekly.json, or undefined if it is absent. */
export const published = <T = unknown>(name: string): T | undefined => byName.get(name) as T | undefined;

export const publishedNames = [...byName.keys()].sort();
