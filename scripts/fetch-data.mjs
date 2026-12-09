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
 *   - World Bank Open Data API                 (population and demographics, CC BY 4.0)
 *   - DHS Program API                          (survey results by province or region)
 *
 * Run:  npm run data            (all sources)
 *       npm run data -- signals (one source: indicators | ihr | signals | rainfall | demographics | subnational)
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'src/data/generated');
const countries = JSON.parse(await readFile(path.join(root, 'src/data/countries.json'), 'utf8'));
const ISO = new Set(countries.map((c) => c.iso3));

const GHO = 'https://ghoapi.azureedge.net/api';

/**
 * The indicator catalogue. One line per indicator:
 *   key    our stable name (used in URLs and CSV file names)
 *   code   WHO Global Health Observatory indicator code
 *   group  where it appears in the explorer
 *   dir    'worse' = higher is worse (warm colours), 'better' = higher is better (green)
 *   kind   'estimate' (modelled by WHO and partners) or 'reported' (notified by countries)
 *   sex    true when WHO publishes female / male / both
 *   pin    fixes other disaggregations to their total
 *   maxYear drops projections beyond this year
 */
const I = (key, code, label, unit, group, dir, kind, decimals = 0, extra = {}) => ({ key, code, label, unit, group, dir, kind, decimals, ...extra });
const SEX = { sex: true };
export const INDICATORS = [
  // --- Infectious diseases
  I('malaria_incidence', 'MALARIA_EST_INCIDENCE', 'Malaria incidence', 'cases per 1,000 population at risk', 'Infectious diseases', 'worse', 'estimate'),
  I('malaria_deaths', 'MALARIA_EST_DEATHS', 'Malaria deaths', 'estimated deaths', 'Infectious diseases', 'worse', 'estimate'),
  I('tb_incidence', 'MDG_0000000020', 'Tuberculosis incidence', 'cases per 100,000 population', 'Infectious diseases', 'worse', 'estimate'),
  I('tb_deaths', 'MDG_0000000017', 'Tuberculosis deaths (HIV-negative)', 'deaths per 100,000 population', 'Infectious diseases', 'worse', 'estimate', 1),
  I('tb_treatment', 'TB_1', 'Tuberculosis treatment coverage', '% of estimated cases', 'Infectious diseases', 'better', 'estimate'),
  I('hiv_incidence', 'SDGHIV', 'New HIV infections', 'per 1,000 uninfected population', 'Infectious diseases', 'worse', 'estimate', 2, SEX),
  I('hiv_prevalence', 'MDG_0000000029', 'HIV prevalence, ages 15 to 49', '% of adults', 'Infectious diseases', 'worse', 'estimate', 1),
  I('hiv_deaths', 'HIV_0000000006', 'HIV-related deaths', 'estimated deaths', 'Infectious diseases', 'worse', 'estimate'),
  I('art_coverage', 'HIV_ARTCOVERAGE', 'Antiretroviral therapy coverage', '% of people living with HIV', 'Infectious diseases', 'better', 'estimate'),
  I('hepb_under5', 'SDGHEPHBSAGPRV', 'Hepatitis B in children under 5', '% with surface antigen', 'Infectious diseases', 'worse', 'estimate', 2),
  I('ntd_interventions', 'SDGNTDTREATMENT', 'People needing treatment for neglected tropical diseases', 'people', 'Infectious diseases', 'worse', 'reported'),
  I('leprosy_cases', 'WHS3_45', 'Leprosy, new cases', 'reported cases', 'Infectious diseases', 'worse', 'reported'),
  I('sleeping_sickness', 'NTD_4', 'Sleeping sickness (gambiense), new cases', 'reported cases', 'Infectious diseases', 'worse', 'reported'),
  I('wash_mortality', 'SDGWSHBOD', 'Deaths from unsafe water, sanitation and hygiene', 'deaths per 100,000 population', 'Infectious diseases', 'worse', 'estimate', 1, SEX),
  // --- Vaccine-preventable diseases
  I('measles_cases', 'WHS3_62', 'Measles cases', 'reported cases', 'Vaccine-preventable diseases', 'worse', 'reported'),
  I('mcv1', 'WHS8_110', 'Measles vaccine coverage (first dose)', '% of one-year-olds', 'Vaccine-preventable diseases', 'better', 'estimate'),
  I('dtp3', 'WHS4_100', 'DTP3 vaccine coverage', '% of one-year-olds', 'Vaccine-preventable diseases', 'better', 'estimate'),
  I('hepb3', 'WHS4_117', 'Hepatitis B vaccine coverage (third dose)', '% of one-year-olds', 'Vaccine-preventable diseases', 'better', 'estimate'),
  I('diphtheria_cases', 'WHS3_41', 'Diphtheria cases', 'reported cases', 'Vaccine-preventable diseases', 'worse', 'reported'),
  I('yellow_fever_cases', 'WHS3_50', 'Yellow fever cases', 'reported cases', 'Vaccine-preventable diseases', 'worse', 'reported'),
  I('rubella_cases', 'WHS3_57', 'Rubella cases', 'reported cases', 'Vaccine-preventable diseases', 'worse', 'reported'),
  I('neonatal_tetanus_cases', 'WHS3_56', 'Neonatal tetanus cases', 'reported cases', 'Vaccine-preventable diseases', 'worse', 'reported'),
  // --- Chronic diseases
  I('ncd_premature', 'NCDMORT3070', 'Premature death from chronic disease', '% chance of dying between 30 and 70 from heart disease, cancer, diabetes or lung disease', 'Chronic diseases', 'worse', 'estimate', 1, { ...SEX, pin: { Dim2: 'AGEGROUP_YEARS30-69' } }),
  I('diabetes', 'NCD_DIABETES_PREVALENCE_AGESTD', 'Diabetes prevalence', '% of adults, age-standardised', 'Chronic diseases', 'worse', 'estimate', 1, { ...SEX, pin: { Dim2: 'AGEGROUP_YEARS18-PLUS' } }),
  I('hypertension', 'NCD_HYP_PREVALENCE_A', 'Hypertension prevalence', '% of adults aged 30 to 79, age-standardised', 'Chronic diseases', 'worse', 'estimate', 1, SEX),
  I('hypertension_diagnosed', 'NCD_HYP_DIAGNOSIS_A', 'Hypertension: diagnosed', '% of adults with hypertension', 'Chronic diseases', 'better', 'estimate', 1, SEX),
  I('hypertension_controlled', 'NCD_HYP_CONTROL_A', 'Hypertension: under control', '% of adults with hypertension', 'Chronic diseases', 'better', 'estimate', 1, SEX),
  I('suicide', 'SDGSUICIDE', 'Suicide rate', 'deaths per 100,000 population', 'Chronic diseases', 'worse', 'estimate', 1, { ...SEX, pin: { Dim2: 'AGEGROUP_YEARSALL' } }),
  // --- Risk factors and environment
  I('obesity', 'NCD_BMI_30A', 'Obesity', '% of adults, age-standardised', 'Risk factors and environment', 'worse', 'estimate', 1, { ...SEX, pin: { Dim2: 'AGEGROUP_YEARS18-PLUS' } }),
  I('tobacco', 'M_Est_tob_curr_std', 'Tobacco use', '% of people aged 15 and over, age-standardised', 'Risk factors and environment', 'worse', 'estimate', 1, { ...SEX, maxYear: 2022 }),
  I('alcohol', 'SA_0000001688', 'Alcohol consumption', 'litres of pure alcohol per adult per year', 'Risk factors and environment', 'worse', 'estimate', 1, { pin: { Dim1: 'SEX_BTSX' } }),
  I('air_pollution_deaths', 'SDGAIRBODA', 'Deaths from air pollution', 'deaths per 100,000 population, age-standardised', 'Risk factors and environment', 'worse', 'estimate', 0, { pin: { Dim1: 'SEX_BTSX', Dim2: 'GHECAUSE_GHE000000' } }),
  I('road_deaths', 'RS_198', 'Road traffic deaths', 'deaths per 100,000 population', 'Risk factors and environment', 'worse', 'estimate', 1, SEX),
  I('water_basic', 'WSH_WATER_BASIC', 'Basic drinking water', '% of population', 'Risk factors and environment', 'better', 'estimate', 0, { pin: { Dim1: 'RESIDENCEAREATYPE_TOTL' } }),
  I('sanitation_basic', 'WSH_SANITATION_BASIC', 'Basic sanitation', '% of population', 'Risk factors and environment', 'better', 'estimate', 0, { pin: { Dim1: 'RESIDENCEAREATYPE_TOTL' } }),
  // --- Mothers, children and nutrition
  I('maternal_mortality', 'MDG_0000000026', 'Maternal mortality', 'deaths per 100,000 live births', 'Mothers, children and nutrition', 'worse', 'estimate'),
  I('under5_mortality', 'MDG_0000000007', 'Under-five mortality', 'deaths per 1,000 live births', 'Mothers, children and nutrition', 'worse', 'estimate', 0, { pin: { Dim1: 'SEX_BTSX', Dim3: 'WEALTHQUINTILE_TOTL' } }),
  I('neonatal_mortality', 'WHOSIS_000003', 'Neonatal mortality', 'deaths per 1,000 live births', 'Mothers, children and nutrition', 'worse', 'estimate', 0, { pin: { Dim1: 'SEX_BTSX' } }),
  I('stunting', 'NUTSTUNTINGPREV', 'Stunting in children under 5', '% of children', 'Mothers, children and nutrition', 'worse', 'estimate', 1, SEX),
  I('anaemia_women', 'NUTRITION_ANAEMIA_REPRODUCTIVEAGE_PREV', 'Anaemia in women aged 15 to 49', '% of women', 'Mothers, children and nutrition', 'worse', 'estimate', 1, { pin: { Dim2: 'PREGNANCYSTATUS_TOTAL' } }),
  // --- Life expectancy and health systems
  I('life_expectancy', 'WHOSIS_000001', 'Life expectancy at birth', 'years', 'Life expectancy and health systems', 'better', 'estimate', 1, SEX),
  I('healthy_life_expectancy', 'WHOSIS_000002', 'Healthy life expectancy at birth', 'years', 'Life expectancy and health systems', 'better', 'estimate', 1, SEX),
  I('uhc_index', 'UHC_INDEX_REPORTED', 'Universal health coverage index', 'index, 0 to 100', 'Life expectancy and health systems', 'better', 'estimate'),
  I('doctors', 'HWF_0001', 'Medical doctors', 'per 10,000 population', 'Life expectancy and health systems', 'better', 'reported', 1),
  I('nurses', 'HWF_0006', 'Nurses and midwives', 'per 10,000 population', 'Life expectancy and health systems', 'better', 'reported', 1),
  I('health_spending', 'GHED_CHEGDP_SHA2011', 'Health spending', '% of GDP', 'Life expectancy and health systems', 'better', 'estimate', 1),
  I('out_of_pocket', 'GHED_OOPSCHE_SHA2011', 'Out-of-pocket health spending', '% of health spending', 'Life expectancy and health systems', 'worse', 'estimate'),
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

const SEXES = { SEX_BTSX: 'B', SEX_FMLE: 'F', SEX_MLE: 'M' };

async function fetchIndicator(ind) {
  let filter = `SpatialDimType eq 'COUNTRY' and TimeDim ge 2000`;
  for (const [dim, value] of Object.entries(ind.pin ?? {})) filter += ` and ${dim} eq '${value}'`;
  const rows = await gho(ind.code, filter);
  const out = { B: {}, F: {}, M: {} };
  let sourceUpdated = '';
  for (const r of rows) {
    if (!ISO.has(r.SpatialDim) || r.NumericValue == null) continue;
    if (ind.maxYear && r.TimeDim > ind.maxYear) continue;
    const s = ind.sex ? SEXES[r.Dim1] : 'B';
    if (!s) continue;
    (out[s][r.SpatialDim] ??= new Map()).set(r.TimeDim, round(r.NumericValue, 2));
    // WHO stamps each value with the date it last changed; keep the newest as "source last updated".
    const changed = r.Date ? new Date(r.Date).toISOString().slice(0, 10) : '';
    if (changed > sourceUpdated) sourceUpdated = changed;
  }
  const tidy = (m) => Object.fromEntries(Object.entries(m).map(([iso, ys]) => [iso, [...ys.entries()].sort((a, b) => a[0] - b[0])]));
  const series = tidy(out.B);
  if (Object.keys(series).length < 10) throw new Error(`${ind.code}: only ${Object.keys(series).length} countries returned`);
  const { pin, maxYear, ...meta } = ind;
  const result = { ...meta, sex: Boolean(ind.sex), sourceUpdated, source: 'WHO Global Health Observatory', sourceUrl: 'https://www.who.int/data/gho/data/indicators', api: `${GHO}/${ind.code}`, series };
  if (ind.sex) result.bySex = { F: tidy(out.F), M: tidy(out.M) };
  return result;
}

async function fetchIndicators() {
  const out = {};
  const queue = [...INDICATORS];
  const failed = [];
  // A few requests at a time: quick, without leaning on the WHO service.
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      for (let ind; (ind = queue.shift()); ) {
        try {
          out[ind.key] = await fetchIndicator(ind);
          console.log(`  ${ind.key}: ${Object.keys(out[ind.key].series).length} countries`);
        } catch (err) {
          failed.push(ind.key);
          console.error(`  ✗ ${ind.key}: ${err.message}`);
        }
      }
    }),
  );
  // If some indicators failed, carry their previous snapshot forward instead of dropping them.
  if (failed.length) {
    const prev = JSON.parse(await readFile(path.join(outDir, 'indicators.json'), 'utf8').catch(() => '{"indicators":{}}')).indicators;
    for (const key of failed) if (prev[key]) out[key] = prev[key];
    if (failed.length > INDICATORS.length / 2) throw new Error(`${failed.length} indicators failed`);
  }
  // Keep the catalogue order.
  return { indicators: Object.fromEntries(INDICATORS.filter((i) => out[i.key]).map((i) => [i.key, out[i.key]])) };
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

/** Population and demographics, from the World Bank's World Development Indicators. */
const WB = [
  ['population', 'SP.POP.TOTL', 'Population', 'people', 0],
  ['pop_growth', 'SP.POP.GROW', 'Population growth', '% a year', 1],
  ['urban', 'SP.URB.TOTL.IN.ZS', 'Living in towns and cities', '% of population', 0],
  ['under15', 'SP.POP.0014.TO.ZS', 'Aged under 15', '% of population', 0],
  ['working_age', 'SP.POP.1564.TO.ZS', 'Aged 15 to 64', '% of population', 0],
  ['over65', 'SP.POP.65UP.TO.ZS', 'Aged 65 and over', '% of population', 1],
  ['fertility', 'SP.DYN.TFRT.IN', 'Births per woman', 'total fertility rate', 1],
  ['birth_rate', 'SP.DYN.CBRT.IN', 'Births', 'per 1,000 people a year', 0],
  ['death_rate', 'SP.DYN.CDRT.IN', 'Deaths', 'per 1,000 people a year', 1],
  ['density', 'EN.POP.DNST', 'Population density', 'people per sq km', 0],
  ['gdp_per_head', 'NY.GDP.PCAP.CD', 'Income per person', 'US$ a year (GDP per head)', 0],
];
async function fetchDemographics() {
  const measures = {};
  let updated = '';
  for (const [key, code, label, unit, decimals] of WB) {
    const res = await getJson(`https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&per_page=20000&date=2000:2030`);
    if (!Array.isArray(res) || !Array.isArray(res[1])) throw new Error(`World Bank ${code}: unexpected reply`);
    updated = res[0].lastupdated > updated ? res[0].lastupdated : updated;
    const series = {};
    for (const r of res[1]) {
      if (!ISO.has(r.countryiso3code) || r.value == null) continue;
      (series[r.countryiso3code] ??= []).push([Number(r.date), Number(Number(r.value).toFixed(decimals + 1))]);
    }
    for (const k of Object.keys(series)) series[k].sort((a, b) => a[0] - b[0]);
    measures[key] = { code, label, unit, decimals, series };
    console.log(`  ${key}: ${Object.keys(series).length} countries`);
  }
  if (Object.keys(measures.population.series).length < 45) throw new Error('population series too thin');
  return { source: 'World Bank, World Development Indicators (CC BY 4.0)', sourceUrl: 'https://data.worldbank.org/', sourceUpdated: updated, measures };
}

/**
 * Survey results by province or region, from the Demographic and Health Surveys
 * (DHS) Program. Each figure is a survey estimate with a margin of error, for the
 * year the survey was done; countries are surveyed every few years, not annually.
 */
const D = (id, key, label, unit, group, dir, decimals = 1) => ({ id, key, label, unit, group, dir, decimals });
export const SUBNATIONAL = [
  D('HA_HIVP_B_HIV', 'hiv', 'HIV prevalence', '% of adults tested', 'Infectious diseases', 'worse'),
  D('ML_PMAL_C_RDT', 'malaria_children', 'Malaria in young children', '% of children 6 to 59 months positive on a rapid test', 'Infectious diseases', 'worse'),
  D('ML_NETC_C_ITN', 'itn_children', 'Children sleeping under a treated net', '% of children under 5', 'Infectious diseases', 'better'),
  D('CH_DIAR_C_DIA', 'diarrhoea', 'Children with recent diarrhoea', '% of young children, last two weeks', 'Infectious diseases', 'worse'),
  D('CH_ARIS_C_ARI', 'ari', 'Children with signs of chest infection', '% of young children, last two weeks', 'Infectious diseases', 'worse'),
  D('CH_FEVR_C_FEV', 'fever', 'Children with recent fever', '% of young children, last two weeks', 'Infectious diseases', 'worse'),
  D('CH_VACC_C_BAS', 'vacc_basic', 'Children with all basic vaccinations', '% of children 12 to 23 months', 'Vaccination', 'better'),
  D('CH_VACC_C_MSL', 'vacc_measles', 'Measles vaccination', '% of children 12 to 23 months', 'Vaccination', 'better'),
  D('CH_VACC_C_DP3', 'vacc_dtp3', 'DTP3 vaccination', '% of children 12 to 23 months', 'Vaccination', 'better'),
  D('CH_VACC_C_NON', 'vacc_none', 'Children with no vaccinations', '% of children 12 to 23 months', 'Vaccination', 'worse'),
  D('AN_NUTS_W_OWT', 'overweight_women', 'Women overweight or obese', '% of women 15 to 49', 'Chronic disease risks', 'worse'),
  D('AN_NUTS_W_OBS', 'obese_women', 'Women with obesity', '% of women 15 to 49', 'Chronic disease risks', 'worse'),
  D('AH_TOBC_M_ANY', 'smoking_men', 'Men who smoke', '% of men 15 to 49', 'Chronic disease risks', 'worse'),
  D('AN_ANEM_W_ANY', 'anaemia_women', 'Women with anaemia', '% of women 15 to 49', 'Chronic disease risks', 'worse'),
  D('CM_ECMR_C_U5M', 'under5', 'Under-five mortality', 'deaths per 1,000 live births', 'Mothers and children', 'worse', 0),
  D('CN_NUTS_C_HA2', 'stunting', 'Children stunted', '% of children under 5', 'Mothers and children', 'worse'),
  D('CN_NUTS_C_WH2', 'wasting', 'Children wasted', '% of children under 5', 'Mothers and children', 'worse'),
  D('RH_DELA_C_SKP', 'skilled_birth', 'Births with a skilled attendant', '% of births', 'Mothers and children', 'better'),
  D('RH_ANCN_W_N4P', 'anc4', 'Four or more antenatal visits', '% of women with a recent birth', 'Mothers and children', 'better'),
  D('FP_CUSM_W_MOD', 'contraception', 'Modern contraceptive use', '% of married women 15 to 49', 'Mothers and children', 'better'),
  D('FE_FRTR_W_TFR', 'fertility', 'Births per woman', 'total fertility rate', 'Mothers and children', 'neutral'),
  D('WS_SRCE_P_IMP', 'water', 'Improved water source', '% of population', 'Living conditions', 'better'),
  D('WS_TLET_P_IMP', 'sanitation', 'Improved sanitation', '% of population', 'Living conditions', 'better'),
  D('HC_ELEC_P_ELC', 'electricity', 'Homes with electricity', '% of population', 'Living conditions', 'better'),
  D('ED_LITR_W_LIT', 'literacy_women', 'Women who can read', '% of women 15 to 49', 'Living conditions', 'better'),
];
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and')
  .replace(/\b(province|region|state|county|district|governorate|city|urban|rural|wilaya|prefecture|federal capital territory|administration|zone)\b/g, '')
  .replace(/[^a-z0-9]/g, '');
// Countries whose map shows the borders from before a reform in the given year.
const OLD_MAP = { SLE: 2017, TZA: 2016 };
async function fetchSubnational() {
  const areas = JSON.parse(await readFile(path.join(root, 'src/data/areas.json'), 'utf8'));
  const list = (await getJson('https://api.dhsprogram.com/rest/dhs/countries?f=json&perpage=300')).Data.filter((c) => ISO.has(c.ISO3_CountryCode));
  const byId = new Map(SUBNATIONAL.map((d) => [d.id, d]));
  const out = {};
  let failed = 0;
  for (const c of list) {
    const iso = c.ISO3_CountryCode;
    try {
      const rows = [];
      for (let page = 1; page < 30; page++) {
        const res = await getJson(`https://api.dhsprogram.com/rest/dhs/data?countryIds=${c.DHS_CountryCode}&indicatorIds=${SUBNATIONAL.map((d) => d.id).join(',')}&breakdown=subnational&f=json&perpage=5000&page=${page}&returnFields=IndicatorId,Value,SurveyId,SurveyYear,SurveyYearLabel,SurveyType,CharacteristicLabel,CILow,CIHigh,LevelRank,IsPreferred,ByVariableLabel`);
        rows.push(...res.Data);
        if (page >= res.TotalPages) break;
      }
      // Match survey region names to the boundaries on our map.
      const lookup = new Map();
      // An area's own name always wins over another area's alternative spelling.
      for (const a of areas[iso]?.areas ?? []) lookup.set(norm(a.name), a.id);
      for (const a of areas[iso]?.areas ?? []) for (const n of a.alt) if (norm(n) && !lookup.has(norm(n))) lookup.set(norm(n), a.id);
      // The survey programme marks a region whose borders changed, e.g.
      // "Volta (post 2022)" or "Equateur (>= 2015)". The marked one is today's
      // region; an unmarked or "pre" label with the same name has other borders
      // and must not be drawn on today's map.
      // Where our map still shows the older borders (OLD_MAP), it is the other way
      // round: the "before" label is the one that fits the map.
      const current = OLD_MAP[iso]
        ? new RegExp(`\\s*\\((?:before|pre)\\s*${OLD_MAP[iso]}\\)\\s*$`, 'i')
        : /\s*\((?:post|>=|since)\s*\d{4}\)\s*$/i;
      const label = (r) => String(r.CharacteristicLabel).replace(/^\.+/, '').trim();
      const changed = new Set(rows.map(label).filter((n) => current.test(n)).map((n) => norm(n.replace(current, ''))));
      const surveys = {};
      const measures = {};
      for (const r of rows) {
        const d = byId.get(r.IndicatorId);
        if (!d || r.Value == null || !r.IsPreferred) continue;
        let name = label(r);
        if (!name) continue;
        surveys[r.SurveyId] = { year: r.SurveyYear, label: `${r.SurveyYearLabel} ${r.SurveyType}` };
        const m = (measures[d.key] ??= {});
        // Rows without a level are groupings of several regions; keep them apart.
        const lvl = ((m[r.SurveyId] ??= {})[r.LevelRank || 9] ??= []);
        let id = null;
        if (current.test(name)) {
          const plain = name.replace(current, '').trim();
          id = lookup.get(norm(plain)) ?? null;
          if (id) name = plain;
        } else if (!changed.has(norm(name))) {
          id = lookup.get(norm(name)) ?? null;
        }
        const row = [name, r.Value, id];
        if (r.CILow && r.CIHigh) row.push(r.CILow, r.CIHigh);
        lvl.push(row);
      }
      const keep = {};
      for (const [key, bySurvey] of Object.entries(measures)) {
        const ids = Object.keys(bySurvey).sort((a, b) => surveys[b].year - surveys[a].year).slice(0, 3);
        keep[key] = ids.map((id) => {
          // Prefer the level that lines up with the map; otherwise the broadest one.
          const levels = Object.entries(bySurvey[id]).map(([rank, list]) => ({ rank: Number(rank), list, hit: list.filter((x) => x[2]).length }));
          levels.sort((a, b) => b.hit - a.hit || a.rank - b.rank);
          const best = levels[0];
          const seen = new Set();
          const list = best.list.filter((x) => !seen.has(x[0]) && seen.add(x[0])).map((x) => (best.hit ? x : [x[0], x[1], null, ...x.slice(3)]));
          return { survey: id, rows: list };
        }).filter((s) => s.rows.length > 1);
        if (!keep[key].length) delete keep[key];
      }
      const used = new Set(Object.values(keep).flatMap((l) => l.map((s) => s.survey)));
      if (Object.keys(keep).length) out[iso] = { surveys: Object.fromEntries(Object.entries(surveys).filter(([k]) => used.has(k))), measures: keep };
    } catch (err) {
      failed++;
      console.warn(`  ${iso}: ${err.message}`);
    }
  }
  const n = Object.keys(out).length;
  console.log(`  subnational: ${n} countries (${failed} failed)`);
  if (n < 25) throw new Error('too few countries returned');
  return {
    source: 'The DHS Program (Demographic and Health Surveys), ICF',
    sourceUrl: 'https://www.dhsprogram.com/',
    api: 'https://api.dhsprogram.com/',
    catalogue: SUBNATIONAL.map(({ id, ...d }) => ({ ...d, code: id })),
    countries: out,
  };
}

const SOURCES = { indicators: fetchIndicators, ihr: fetchIhr, signals: fetchSignals, rainfall: fetchRainfall, demographics: fetchDemographics, subnational: fetchSubnational };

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
