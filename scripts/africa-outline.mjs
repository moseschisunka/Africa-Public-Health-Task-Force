// Prints one SVG path for the outline of Africa (mainland + Madagascar), fitted to a 100x100 box.
import { geoAzimuthalEqualArea, geoPath } from 'd3-geo';
import { merge } from 'topojson-client';
import { readFileSync } from 'node:fs';
const world = JSON.parse(readFileSync(new URL('../node_modules/world-atlas/countries-110m.json', import.meta.url)));
const countries = JSON.parse(readFileSync(new URL('../src/data/countries.json', import.meta.url)));
const nums = new Set(countries.map((c) => c.num));
const geoms = world.objects.countries.geometries.filter((g) => nums.has(String(g.id).padStart(3, '0')) || ['Somaliland', 'W. Sahara'].includes(g.properties.name));
const shape = merge(world, geoms);
const proj = geoAzimuthalEqualArea().rotate([-18, -3]).fitExtent([[0, 0], [100, 100]], shape);
const d = geoPath(proj.precision(0.5)).digits?.(1) ?? geoPath(proj);
console.log((typeof d === 'function' ? d(shape) : geoPath(proj)(shape)).replace(/(\d+\.\d)\d+/g, '$1'));
