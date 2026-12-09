/**
 * Builds the first-level administrative boundaries (provinces, regions, counties)
 * used by the country atlas, in the same flat coordinates as the Africa map so the
 * page can zoom from the continent into a country without redrawing anything.
 *
 * Source: Natural Earth 10m "admin 1 states and provinces" (public domain).
 * Run by hand when boundaries change:  node scripts/build-geo.mjs <path-to-geojson>
 * Without a path the file is downloaded.
 *
 * Writes public/geo/<iso3>.json (loaded when a visitor opens a country),
 * src/data/areas.json (names only, for tagging and search) and
 * src/data/atlas-base.json (country outlines for the continental view).
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { geoAzimuthalEqualArea, geoPath, geoArea } from 'd3-geo';
import { feature } from 'topojson-client';
import { topology } from 'topojson-server';
import { presimplify, simplify, quantile } from 'topojson-simplify';

const SRC = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson';
const W = 560, H = 600;
const countries = JSON.parse(await readFile('src/data/countries.json', 'utf8'));
const byNum = new Map(countries.map((c) => [c.num, c]));
const iso = new Set(countries.map((c) => c.iso3));
const alias = { SDS: 'SSD', SOL: 'SOM' }; // Natural Earth codes for South Sudan and Somaliland

// The projection must match src/components/AfricaMap.astro exactly.
const w110 = JSON.parse(await readFile('node_modules/world-atlas/countries-110m.json', 'utf8'));
const fit = feature(w110, w110.objects.countries).features.filter((f) => byNum.has(String(f.id).padStart(3, '0')) || ['Somaliland', 'W. Sahara'].includes(f.properties.name));
const projection = geoAzimuthalEqualArea().rotate([-18, -3]).fitExtent([[6, 6], [W - 6, H - 6]], { type: 'FeatureCollection', features: fit });
const path = geoPath(projection).digits(2);
const r2 = (n) => Math.round(n * 100) / 100;
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Continental view: 50m outlines, sharper than the 110m map when zoomed.
const w50 = JSON.parse(await readFile('node_modules/world-atlas/countries-50m.json', 'utf8'));
const base = [];
for (const f of feature(w50, w50.objects.countries).features) {
  const c = byNum.get(String(f.id).padStart(3, '0')) ?? (f.properties.name === 'Somaliland' ? countries.find((x) => x.iso3 === 'SOM') : undefined);
  if (!c && f.properties.name !== 'W. Sahara') continue;
  const [[x0, y0], [x1, y1]] = path.bounds(f);
  base.push({ iso3: c?.iso3 ?? null, d: geoPath(projection).digits(1)(f), box: [x0, y0, x1, y1].map(r2) });
}
const drawn = new Set(base.map((b) => b.iso3));
const islands = countries.filter((c) => !drawn.has(c.iso3)).map((c) => { const [x, y] = projection([c.lon, c.lat]); return { iso3: c.iso3, x: r2(x), y: r2(y) }; });
await writeFile('src/data/atlas-base.json', JSON.stringify({ w: W, h: H, shapes: base, islands }));

const raw = JSON.parse(process.argv[2] ? await readFile(process.argv[2], 'utf8') : await (await fetch(SRC)).text());
const groups = {};
for (const f of raw.features) {
  const a = alias[f.properties.adm0_a3] ?? f.properties.adm0_a3;
  if (iso.has(a) && f.geometry) (groups[a] ??= []).push(f);
}

await mkdir('public/geo', { recursive: true });
const names = {};
let bytes = 0;
for (const c of countries) {
  const feats = groups[c.iso3] ?? [];
  if (!feats.length) { console.warn('no boundaries for', c.iso3); continue; }
  // Share borders between neighbours, then drop detail the screen cannot show.
  let topo = presimplify(topology({ a: { type: 'FeatureCollection', features: feats } }, 1e5));
  const keep = feats.length > 60 ? 0.9 : feats.length > 25 ? 0.82 : 0.72;
  topo = simplify(topo, quantile(topo, keep));
  const out = feature(topo, topo.objects.a).features;
  const seen = new Map();
  const areas = [];
  let box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const f of out) {
    const p = f.properties;
    const d = path(f);
    if (!d) continue;
    const name = (p.name_en || p.name || p.gn_name || '').trim();
    if (!name) continue;
    let id = slug(name);
    seen.set(id, (seen.get(id) ?? 0) + 1);
    if (seen.get(id) > 1) id += `-${seen.get(id)}`;
    const [[x0, y0], [x1, y1]] = path.bounds(f);
    box = [Math.min(box[0], x0), Math.min(box[1], y0), Math.max(box[2], x1), Math.max(box[3], y1)];
    const [cx, cy] = path.centroid(f);
    const alt = [p.name, p.name_alt, p.name_local, p.gn_name, p.woe_name].flatMap((s) => (s ? String(s).split('|') : [])).map((s) => s.trim()).filter((s) => s && s !== name);
    areas.push({ id, name, type: p.type_en || 'Area', alt: [...new Set(alt)], d, c: [r2(cx), r2(cy)], box: [x0, y0, x1, y1].map(r2), km2: Math.round(geoArea(f) * 6371 * 6371), fill: path.area(f) / (Math.max(x1 - x0, 0.01) * Math.max(y1 - y0, 0.01)) });
  }
  // Frame the country on its main landmass. A few small, far-off islands
  // (Rodrigues, Agaléga, Annobón) would otherwise shrink the mainland to a dot.
  // They are still drawn and can be picked from the list.
  const union = (list) => list.reduce((b, a) => [Math.min(b[0], a.box[0]), Math.min(b[1], a.box[1]), Math.max(b[2], a.box[2]), Math.max(b[3], a.box[3])], [Infinity, Infinity, -Infinity, -Infinity]);
  const size = (b) => Math.max(b[2] - b[0], 0.01) * Math.max(b[3] - b[1], 0.01);
  const total = areas.reduce((n, a) => n + a.km2, 0) || 1;
  let core = areas.slice();
  let dropped = 0;
  for (;;) {
    if (core.length < 2) break;
    const now = size(union(core));
    let best = null;
    for (const a of core) {
      // Droppable if it is a small share of the land, or a scatter of islets
      // (land filling under 2% of the box that holds it, as with Seychelles' outer islands).
      const scatter = a.fill < 0.02;
      if (!scatter && a.km2 / total > 0.08) continue;
      const s = size(union(core.filter((x) => x !== a)));
      if (!best || s < best.s) best = { a, s, scatter };
    }
    if (!best || best.s > now * 0.45) break;
    if (!best.scatter) {
      if (dropped + best.a.km2 / total > 0.15) break;
      dropped += best.a.km2 / total;
    }
    core = core.filter((x) => x !== best.a);
  }
  if (core.length < areas.length) {
    console.log(`${c.iso3}: framed without ${areas.filter((a) => !core.includes(a)).map((a) => a.name).join(', ')}`);
    box = union(core);
  }
  areas.sort((a, b) => a.name.localeCompare(b.name));
  const json = JSON.stringify({ iso3: c.iso3, box: box.map(r2), areas: areas.map(({ alt, fill, ...a }) => a) });
  bytes += json.length;
  await writeFile(`public/geo/${c.slug}.json`, json);
  names[c.iso3] = { box: box.map(r2), areas: areas.map(({ id, name, type, alt }) => ({ id, name, type, alt })) };
}
await writeFile('src/data/areas.json', JSON.stringify(names));
console.log(`${Object.keys(names).length} countries, ${Object.values(names).reduce((n, v) => n + v.areas.length, 0)} areas, ${(bytes / 1024).toFixed(0)} KB of boundaries`);
