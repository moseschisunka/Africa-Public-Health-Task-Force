import countriesRaw from '../data/countries.json';
import indicatorsRaw from '../data/generated/indicators.json';
import ihrRaw from '../data/generated/ihr.json';
import signalsRaw from '../data/generated/signals.json';
import rainfallRaw from '../data/generated/rainfall.json';

export interface Country {
  iso3: string;
  num: string;
  name: string;
  slug: string;
  city: string;
  lat: number;
  lon: number;
  region: 'North' | 'West' | 'Central' | 'East' | 'Southern';
  aliases: string[];
}
export const countries = (countriesRaw as Country[]).slice().sort((a, b) => a.name.localeCompare(b.name));
export const byIso = new Map(countries.map((c) => [c.iso3, c]));
export const regions = ['North', 'West', 'Central', 'East', 'Southern'] as const;

export interface Indicator {
  key: string;
  code: string;
  label: string;
  unit: string;
  kind: 'estimate' | 'reported';
  decimals: number;
  source: string;
  sourceUrl: string;
  api: string;
  series: Record<string, [number, number][]>;
}
export const indicators = indicatorsRaw.indicators as unknown as Record<string, Indicator>;
export const indicatorsFetchedAt = indicatorsRaw.fetchedAt;

/** Latest available value per country, within `maxAge` years of the newest year in the indicator. */
export function latestMap(key: string, maxAge = 3): { year: number; values: Record<string, { year: number; value: number }> } {
  const ind = indicators[key];
  const newest = Math.max(...Object.values(ind.series).map((s) => s.at(-1)![0]));
  const values: Record<string, { year: number; value: number }> = {};
  for (const [iso, s] of Object.entries(ind.series)) {
    const [year, value] = s.at(-1)!;
    if (newest - year <= maxAge) values[iso] = { year, value };
  }
  return { year: newest, values };
}

export function latest(key: string, iso: string): { year: number; value: number } | null {
  const s = indicators[key]?.series[iso];
  if (!s?.length) return null;
  const [year, value] = s.at(-1)!;
  return { year, value };
}

export function seriesOf(key: string, iso: string): [number, number][] {
  return indicators[key]?.series[iso] ?? [];
}

/** Continental roll-up per year: total for counts, median for rates and percentages. */
export function continental(key: string, how: 'sum' | 'median', minCountries = 30): [number, number][] {
  const byYear = new Map<number, number[]>();
  for (const s of Object.values(indicators[key].series)) for (const [y, v] of s) byYear.set(y, [...(byYear.get(y) ?? []), v]);
  return [...byYear.entries()]
    .filter(([, vs]) => vs.length >= minCountries)
    .sort((a, b) => a[0] - b[0])
    .map(([y, vs]) => {
      if (how === 'sum') return [y, vs.reduce((a, b) => a + b, 0)] as [number, number];
      const sorted = vs.slice().sort((a, b) => a - b);
      const m = sorted.length / 2;
      return [y, sorted.length % 2 ? sorted[Math.floor(m)] : (sorted[m - 1] + sorted[m]) / 2] as [number, number];
    });
}

export function median(vs: number[]): number {
  const s = vs.slice().sort((a, b) => a - b);
  const m = s.length / 2;
  return s.length % 2 ? s[Math.floor(m)] : (s[m - 1] + s[m]) / 2;
}

// ---- IHR readiness -------------------------------------------------------
export const ihr = ihrRaw as unknown as {
  fetchedAt: string;
  label: string;
  unit: string;
  source: string;
  sourceUrl: string;
  latestYear: number;
  capacities: Record<string, string>;
  countries: Record<string, { total: [number, number][]; capYear: number; caps: Record<string, number> }>;
};

export function ihrLatest(): Record<string, { year: number; value: number }> {
  const out: Record<string, { year: number; value: number }> = {};
  for (const [iso, c] of Object.entries(ihr.countries)) {
    const [year, value] = c.total.at(-1)!;
    if (ihr.latestYear - year <= 2) out[iso] = { year, value };
  }
  return out;
}

// ---- Outbreak signals ----------------------------------------------------
export interface Signal {
  id: string;
  title: string;
  disease: string;
  date: string;
  url: string;
  countries: string[];
  regional: boolean;
  summary: string;
}
export const signals = signalsRaw as unknown as { fetchedAt: string; source: string; sourceUrl: string; scanned: number; items: Signal[] };

export interface OutbreakEvent {
  key: string;
  disease: string;
  countries: string[];
  regional: boolean;
  first: string;
  latest: Signal;
  notices: Signal[];
}

const eventKey = (d: string) =>
  d
    .toLowerCase()
    .replace(/^outbreak of (suspected )?/, '')
    .replace(/haemorrhagic fever/, 'virus disease')
    .trim();

/**
 * Group notices into events: same disease, with no gap longer than 120 days
 * between consecutive notices. Newest first.
 */
export function outbreakEvents(): OutbreakEvent[] {
  const events: OutbreakEvent[] = [];
  const open = new Map<string, OutbreakEvent>();
  for (const s of signals.items) {
    const key = eventKey(s.disease);
    const ev = open.get(key);
    const gap = ev ? (new Date(ev.first).getTime() - new Date(s.date).getTime()) / 86_400_000 : Infinity;
    if (ev && gap <= 120) {
      ev.notices.push(s);
      ev.first = s.date;
      for (const c of s.countries) if (!ev.countries.includes(c)) ev.countries.push(c);
      ev.regional ||= s.regional;
    } else {
      const fresh: OutbreakEvent = { key: `${key}-${s.date}`, disease: s.disease, countries: [...s.countries], regional: s.regional, first: s.date, latest: s, notices: [s] };
      events.push(fresh);
      open.set(key, fresh);
    }
  }
  return events;
}

/** Events with a WHO notice in the `days` before the snapshot was taken. */
export function recentEvents(days = 120): OutbreakEvent[] {
  const ref = new Date(signals.fetchedAt).getTime();
  return outbreakEvents().filter((e) => (ref - new Date(e.latest.date).getTime()) / 86_400_000 <= days);
}

/** Countries named in a notice published in the last `days` days. */
export function recentCountries(days = 120): string[] {
  const ref = new Date(signals.fetchedAt).getTime();
  return [...new Set(signals.items.filter((s) => (ref - new Date(s.date).getTime()) / 86_400_000 <= days).flatMap((s) => s.countries))];
}

// ---- Rainfall ------------------------------------------------------------
export const rainfall = rainfallRaw as unknown as {
  fetchedAt: string;
  source: string;
  sourceUrl: string;
  today: string;
  unit: string;
  cities: { iso3: string; city: string; days: [string, number][] }[];
};

export function rainSummary() {
  return rainfall.cities.map((c) => {
    const past = c.days.filter(([d]) => d < rainfall.today);
    const next = c.days.filter(([d]) => d >= rainfall.today);
    const sum = (a: [string, number][]) => Math.round(a.reduce((t, [, v]) => t + v, 0) * 10) / 10;
    return { ...c, country: byIso.get(c.iso3)!, past30: sum(past), last7: sum(past.slice(-7)), next7: sum(next), wettest: Math.max(...c.days.map(([, v]) => v)) };
  });
}
