/** Configuration for the disease trend pages under /watch/diseases/. */
export interface DiseasePage {
  slug: string;
  name: string;
  lede: string;
  /** Indicator on the map. */
  map: { key: string; ramp: 'burden' | 'cover'; title: string };
  /** Indicator for the ranked bars. */
  rank: { key: string; title: string; ramp: 'burden' | 'cover'; order: 'high' | 'low' };
  /** Indicator for the long-run trend and the country explorer. */
  trend: { key: string; how: 'sum' | 'median'; title: string };
  reading: string[];
  caveats: string[];
  model?: { slug: string; label: string };
}

export const diseases: DiseasePage[] = [
  {
    slug: 'malaria',
    name: 'Malaria',
    lede: 'Estimated incidence and deaths for every African country with malaria transmission, from WHO estimates.',
    map: { key: 'malaria_incidence', ramp: 'burden', title: 'Malaria incidence' },
    rank: { key: 'malaria_deaths', title: 'Most estimated malaria deaths', ramp: 'burden', order: 'high' },
    trend: { key: 'malaria_incidence', how: 'median', title: 'Malaria incidence over time' },
    reading: [
      'Incidence is expressed per 1,000 people at risk, so countries can be compared whatever their size.',
      'Deaths are absolute numbers, so large populations dominate the ranking.',
      'A flat line after years of decline is the pattern to worry about: it usually means interventions are no longer gaining ground.',
    ],
    caveats: [
      'These are modelled estimates, not counts of confirmed cases. WHO revises the whole series each year, so past values can change.',
      'Countries certified malaria-free or without transmission are shown as no data.',
      'National figures hide large differences between districts.',
    ],
    model: { slug: 'malaria-effective-coverage', label: 'Coverage is not protection' },
  },
  {
    slug: 'measles',
    name: 'Measles',
    lede: 'First-dose measles vaccine coverage and reported measles cases. Measles is the early warning for every other gap in immunisation.',
    map: { key: 'mcv1', ramp: 'cover', title: 'Measles vaccine coverage, first dose' },
    rank: { key: 'measles_cases', title: 'Most reported measles cases', ramp: 'burden', order: 'high' },
    trend: { key: 'mcv1', how: 'median', title: 'First-dose coverage over time' },
    reading: [
      'Measles is so contagious that about 95% of people need to be immune to prevent outbreaks. The map shows how far each country is from that.',
      'Reported cases reflect both real outbreaks and the strength of surveillance. A country that finds many cases may simply be looking harder.',
      'Watch for coverage dips: an outbreak typically follows one by two to four years, once enough unvaccinated children have accumulated.',
    ],
    caveats: [
      'Coverage figures are WHO and UNICEF estimates (WUENIC), revised annually.',
      'Reported cases are what countries notified to WHO. Under-reporting is substantial and varies between countries and years.',
      'The most recent year of case reports is often incomplete.',
    ],
    model: { slug: 'seir-response-timing', label: 'When the response starts (try the measles-like scenario)' },
  },
  {
    slug: 'tuberculosis',
    name: 'Tuberculosis',
    lede: 'Estimated tuberculosis incidence per 100,000 people. A slow epidemic that outlasts every emergency around it.',
    map: { key: 'tb_incidence', ramp: 'burden', title: 'Tuberculosis incidence' },
    rank: { key: 'tb_incidence', title: 'Highest tuberculosis incidence', ramp: 'burden', order: 'high' },
    trend: { key: 'tb_incidence', how: 'median', title: 'Tuberculosis incidence over time' },
    reading: [
      'Incidence counts new and relapse cases arising each year, whether or not they were diagnosed.',
      'Tuberculosis changes slowly, so a sustained fall of a few percent a year is real progress.',
      'High incidence in southern Africa is closely tied to HIV.',
    ],
    caveats: [
      'Incidence is estimated by WHO from notifications, surveys and expert review, with wide uncertainty in some countries.',
      'Estimates are revised each year as methods and data improve.',
    ],
  },
];
