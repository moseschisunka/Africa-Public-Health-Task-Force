/** Site-wide settings. Edit here; every page reads from this file. */
export const site = {
  name: 'Africa Public Health Task Force',
  short: 'APHTF',
  tagline: 'So the next pandemic finds Africa ready.',
  description:
    'An independent task force of epidemiologists, biostatisticians, clinicians, environmental health specialists and engineers building outbreak intelligence, models and health software for Africa.',
  repo: 'https://github.com/moseschisunka/Africa-Public-Health-Task-Force',
  /**
   * Public contact address for enquiries, applications and consultation requests.
   * Leave empty until the task force has its own mailbox: forms then fall back to
   * the GitHub channel below instead of exposing a personal address.
   */
  contactEmail: 'chisunkamoses69@gmail.com',
  /** Optional form backend (for example a Formspree endpoint). Empty = forms open the visitor's email app. */
  formEndpoint: '',
  founded: 2026,
  base: 'Lusaka, Zambia',
};

export const nav = [
  { href: '/watch/', label: 'Watch', hint: 'Signals, diseases and readiness' },
  { href: '/models/', label: 'Model Lab', hint: 'Experimental disease models' },
  { href: '/research/', label: 'Research', hint: 'Programmes and publications' },
  { href: '/briefings/', label: 'Briefings', hint: 'Analysis and field notes' },
  { href: '/software/', label: 'Software', hint: 'Tools we build' },
  { href: '/task-force/', label: 'Task Force', hint: 'People and working groups' },
  { href: '/advisory/', label: 'Advisory', hint: 'For ministries and partners' },
];

export const groups = [
  { id: 'surveillance', name: 'Surveillance and Epidemic Intelligence', short: 'Surveillance', blurb: 'Signal detection, outbreak investigation support, line-list analysis and the weekly reading of what is moving on the continent.' },
  { id: 'modelling', name: 'Modelling and Biostatistics', short: 'Modelling', blurb: 'Transmission models, forecasting, study design, sample-size and analysis plans that hold up to scrutiny.' },
  { id: 'clinical', name: 'Clinical and Case Management', short: 'Clinical', blurb: 'Doctors, nurses and laboratory scientists who keep analysis honest about what happens at the bedside and the bench.' },
  { id: 'environment', name: 'Environment, Climate and One Health', short: 'Environment', blurb: 'Water, sanitation, vectors, animal health and climate: the conditions that decide where the next outbreak starts.' },
  { id: 'engineering', name: 'Digital Health Engineering', short: 'Engineering', blurb: 'Surveillance, case-management and facility-records software built for low bandwidth, power cuts and real clinics.' },
  { id: 'policy', name: 'Policy and Advisory', short: 'Policy', blurb: 'Turning evidence into briefs, protocols and recommendations a ministry can act on this week.' },
] as const;

export type GroupId = (typeof groups)[number]['id'];
