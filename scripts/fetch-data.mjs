#!/usr/bin/env node
/**
 * APHTF data pipeline.
 *
 * Pulls open, machine-readable public health data for African countries and
 * writes compact JSON snapshots into src/data/generated/. The site is built
 * from those snapshots, so a failed fetch never breaks the site: the previous
 * snapshot simply stays in place and the page shows its real "last updated" date.
 *
 * Sources (all open, no API key):
 *   - WHO Global Health Observatory OData API  (annual indicators)
 *   - WHO Disease Outbreak News API            (outbreak signals)
 *   - Open-Meteo forecast API                  (daily rainfall, CC BY 4.0)
 *
 * Run:  npm run data            (all sources)
 *       npm run data -- signals (one source: indicators | ihr | signals | rainfall)
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'src/data/generated');
const countries = JSON.parse(await readFile(path.join(root, 'src/data/countries.json'), 'utf8'));
const ISO = new Set(countries.map((c) => c.iso3));

const GHO = 'https://ghoapi.azureedge.net/api';

/** Indicators shown on the site. `dim1` pins a disaggregation to its total. */
export const INDICATORS = [
  { key: 'malaria_incidence', code: 'MALARIA_EST_INCIDENCE', label: 'Malaria incidence', unit: 'cases per 1,000 population at risk', kind: 'estimate', decimals: 0 },
  { key: 'malaria_deaths', code: 'MALARIA_EST_DEATHS', label: 'Malaria deaths', unit: 'estimated deaths', kind: 'estimate', decimals: 0 },
  { key: 'measles_cases', code: 'WHS3_62', label: 'Measles cases', unit: 'reported cases', kind: 'reported', decimals: 0 },
  { key: 'mcv1', code: 'WHS8_110', label: 'Measles vaccine coverage (first dose)', unit: '% of one-year-olds', kind: 'estimate', decimals: 0 },
  { key: 'tb_incidence', code: 'MDG_0000000020', label: 'Tuberculosis incidence', unit: 'cases per 100,000 population', kind: 'estimate', decimals: 0 },
  { key: 'uhc_index', code: 'UHC_INDEX_REPORTED', label: 'Universal health coverage index', unit: 'index, 0 to 100', kind: 'estimate', decimals: 0 },
  { key: 'doctors', code: 'HWF_0001', label: 'Medical doctors', unit: 'per 10,000 population', kind: 'reported', decimals: 1 },
  { key: 'water_basic', code: 'WSH_WATER_BASIC', label: 'Basic drinking water', unit: '% of population', kind: 'estimate', decimals: 0, dim1: 'RESIDENCEAREATYPE_TOTL' },
  { key: 'sanitation_basic', code: 'WSH_SANITATION_BASIC', label: 'Basic sanitation', unit: '% of population', kind: 'estimate', decimals: 0, dim1: 'RESIDENCEAREATYPE_TOTL' },
];

const IHR_CAPACITIES = {
  C01: 'Policy, legal and normative instruments',
  C02: 'IHR coordination and focal point',
  C03: 'Financing',
  C04: 'Laboratory',
  C05: 'Surveillance',
  C06: 'Human resources',
  C07: 'Health emergency management',
  C08: 'Health services provision',
  C09: 'Infection prevention and control',
  C10: 'Risk communication and community engagement',
  C11: 'Points of entry and border health',
  C12: 'Zoonotic diseases',
  C13: 'Food safety',
  C14: 'Chemical events',
  C15: 'Radiation emergencies',
};

async function getJson(url, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
    }
  }
  throw new Error(`${url.slice(0, 90)}… failed: ${lastErr?.message}`);
}

/** Fetch every page of a GHO OData query. */
async function gho(code, filter) {
  let url = `${GHO}/${code}?$filter=${encodeURIComponent(filter)}`;
  const rows = [];
  while (url) {
    const page = await getJson(url);
    rows.push(...page.value);
    url = page['@odata.nextLink'] ?? null;
  }
  return rows;
}

const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

async function fetchIndicators() {
  const out = {};
  for (const ind of INDICATORS) {
    let filter = `SpatialDimType eq 'COUNTRY' and TimeDim ge 2000`;
    if (ind.dim1) filter += ` and Dim1 eq '${ind.dim1}'`;
    const rows = await gho(ind.code, filter);
    const series = {};
    for (const r of rows) {
      if (!ISO.has(r.SpatialDim) || r.NumericValue == null) continue;
      (series[r.SpatialDim] ??= []).push([r.TimeDim, round(r.NumericValue, 2)]);
    }
    for (const iso of Object.keys(series)) series[iso].sort((a, b) => a[0] - b[0]);
    if (Object.keys(series).length < 10) throw new Error(`${ind.code}: only ${Object.keys(series).length} countries returned`);
    out[ind.key] = {
      ...ind,
      source: 'WHO Global Health Observatory',
      sourceUrl: `https://www.who.int/data/gho/data/indicators`,
      api: `${GHO}/${ind.code}`,
      series,
    };
    console.log(`  ${ind.key}: ${Object.keys(series).length} countries`);
  }
  return { indicators: out };
}

async function fetchIhr() {
  const rows = await gho('SDGIHR2021', `SpatialDimType eq 'COUNTRY' and (ParentLocationCode eq 'AFR' or ParentLocationCode eq 'EMR')`);
  const byCountry = {};
  let latestYear = 0;
  for (const r of rows) {
    if (!ISO.has(r.SpatialDim) || r.NumericValue == null) continue;
    const c = (byCountry[r.SpatialDim] ??= { total: {}, caps: {} });
    if (r.Dim1 === 'IHRSPARCAPACITYLEVEL_TOTL') {
      c.total[r.TimeDim] = r.NumericValue;
      latestYear = Math.max(latestYear, r.TimeDim);
    } else {
      // Capacity-level averages carry a Dim2 code with no "_n" indicator suffix.
      const m = /^IHRSPARINDICATORSCORE_(C\d\d)$/.exec(r.Dim2 ?? '');
      if (m) ((c.caps[r.TimeDim] ??= {})[m[1]] = r.NumericValue);
    }
  }
  const out = {};
  for (const [iso, c] of Object.entries(byCountry)) {
    const years = Object.keys(c.total).map(Number).sort((a, b) => a - b);
    if (!years.length) continue;
    const last = years.at(-1);
    out[iso] = { total: years.map((y) => [y, c.total[y]]), capYear: last, caps: c.caps[last] ?? {} };
  }
  if (Object.keys(out).length < 10) throw new Error('IHR: too few countries');
  console.log(`  ihr: ${Object.keys(out).length} countries, latest year ${latestYear}`);
  return {
    label: 'IHR core capacity score (SPAR)',
    unit: 'average of 15 capacities, 0 to 100',
    source: 'WHO Global Health Observatory, State Party Self-Assessment Annual Report',
    sourceUrl: 'https://extranet.who.int/e-spar',
    latestYear,
    capacities: IHR_CAPACITIES,
    countries: out,
  };
}

const stripHtml = (html = '') =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&rsquo;|&#39;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;|&quot;/g, '"')
    .replace(/&ndash;|&mdash;/g, '-')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Match African countries in a headline. Longest names first, so "Guinea-Bissau" never counts as "Guinea". */
function countriesIn(title) {
  let text = ` ${title.normalize('NFC')} `.replace(/Papua New Guinea|Dominican Republic|Crimean[-\s]Congo/gi, ' ');
  const names = countries
    .flatMap((c) => [c.name, ...c.aliases].map((n) => [n, c.iso3]))
    .sort((a, b) => b[0].length - a[0].length);
  const found = new Set();
  for (const [name, iso] of names) {
    const re = new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[^\\p{L}]|$)`, 'iu');
    if (re.test(text)) {
      found.add(iso);
      text = text.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'), ' ');
    }
  }
  return [...found];
}

/** The event name: the headline up to the first place name ("Cholera - Sudan" → "Cholera"). */
function diseaseOf(title) {
  const names = countries.flatMap((c) => [c.name, ...c.aliases]).concat(['WHO African Region', 'African Region', 'Africa']);
  let cut = title.length;
  const hay = title.toLowerCase().replace(/crimean[-\s]congo/g, 'crimean-c0ngo');
  for (const n of names) {
    const i = hay.indexOf(n.toLowerCase());
    if (i > 0 && i < cut) cut = i;
  }
  const head = title.slice(0, cut).replace(/[\s,\-–—:(]+$/u, '').replace(/\s+(in|in the|the|the republic of|united republic of)$/i, '').replace(/[\s,\-–—:(]+$/u, '').trim();
  return head || title;
}

async function fetchSignals() {
  const select = 'Title,PublicationDate,UrlName,Summary,Overview,DonId';
  // The API caps $top at 100, so page through the most recent 300 notices.
  const page = { value: [] };
  for (let skip = 0; skip < 300; skip += 100) {
    const url = `https://www.who.int/api/news/diseaseoutbreaknews?$orderby=PublicationDate%20desc&$top=100&$skip=${skip}&$select=${select}`;
    const res = await getJson(url);
    page.value.push(...res.value);
    if (res.value.length < 100) break;
  }
  const items = [];
  // Keep a rolling two-year window. Older notices are sometimes re-dated in bulk
  // by the source, which would otherwise show up as a false surge.
  const cutoff = new Date(Date.now() - 730 * 86_400_000).toISOString();
  for (const r of page.value) {
    if (r.PublicationDate < cutoff) continue;
    const title = stripHtml(r.Title);
    const iso = countriesIn(title);
    const regional = /\bAfrica(n)?\b/i.test(title);
    if (!iso.length && !regional) continue;
    const text = stripHtml(r.Summary || r.Overview);
    const summary = text.length > 360 ? text.slice(0, text.lastIndexOf(' ', 360)) + '…' : text;
    const disease = diseaseOf(title);
    items.push({
      id: r.DonId || r.UrlName,
      title,
      disease,
      date: r.PublicationDate.slice(0, 10),
      url: `https://www.who.int/emergencies/disease-outbreak-news/item/${r.UrlName}`,
      countries: iso,
      regional,
      summary,
    });
  }
  if (!items.length) throw new Error('signals: no African items found');
  console.log(`  signals: ${items.length} Africa-related items of ${page.value.length}, newest ${items[0].date}`);
  return {
    source: 'WHO Disease Outbreak News',
    sourceUrl: 'https://www.who.int/emergencies/disease-outbreak-news',
    scanned: page.value.length,
    items: items.slice(0, 120),
  };
}

async function fetchRainfall() {
  const out = [];
  // Open-Meteo accepts comma-separated coordinates; chunk to keep URLs short.
  for (let i = 0; i < countries.length; i += 27) {
    const chunk = countries.slice(i, i + 27);
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${chunk.map((c) => c.lat).join(',')}` +
      `&longitude=${chunk.map((c) => c.lon).join(',')}` +
      `&daily=precipitation_sum&past_days=30&forecast_days=7&timezone=UTC`;
    const res = await getJson(url);
    const list = Array.isArray(res) ? res : [res];
    list.forEach((loc, j) => {
      const days = loc.daily.time.map((t, k) => [t, loc.daily.precipitation_sum[k] ?? 0]);
      out.push({ iso3: chunk[j].iso3, city: chunk[j].city, days });
    });
  }
  const today = new Date().toISOString().slice(0, 10);
  console.log(`  rainfall: ${out.length} cities`);
  return {
    source: 'Open-Meteo weather API (CC BY 4.0)',
    sourceUrl: 'https://open-meteo.com/',
    today,
    unit: 'mm per day',
    cities: out,
  };
}

const SOURCES = { indicators: fetchIndicators, ihr: fetchIhr, signals: fetchSignals, rainfall: fetchRainfall };

async function main() {
  await mkdir(outDir, { recursive: true });
  const only = process.argv.slice(2).filter((a) => a in SOURCES);
  const todo = only.length ? only : Object.keys(SOURCES);
  const statusPath = path.join(outDir, 'status.json');
  const status = JSON.parse(await readFile(statusPath, 'utf8').catch(() => '{}'));
  let ok = 0;
  for (const name of todo) {
    console.log(`→ ${name}`);
    try {
      const data = await SOURCES[name]();
      const now = new Date().toISOString();
      await writeFile(path.join(outDir, `${name}.json`), JSON.stringify({ fetchedAt: now, ...data }));
      status[name] = { lastSuccess: now, lastAttempt: now, ok: true };
      ok++;
    } catch (err) {
      console.error(`  ✗ ${name} failed, keeping previous snapshot: ${err.message}`);
      status[name] = { ...(status[name] ?? {}), lastAttempt: new Date().toISOString(), ok: false, error: String(err.message).slice(0, 200) };
    }
  }
  await writeFile(statusPath, JSON.stringify(status, null, 2) + '\n');
  console.log(`Done: ${ok}/${todo.length} sources refreshed.`);
  if (ok === 0) process.exit(1);
}

await main();
