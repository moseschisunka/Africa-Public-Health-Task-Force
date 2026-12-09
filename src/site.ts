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
  base: 'Copperbelt, Zambia',
};

/** Who we are and what we stand for. Shown on the home page and on /task-force/. */
export const purpose = {
  vision: 'An Africa that sees health threats early, understands them clearly and answers them with its own people and tools, so that the next pandemic finds us ready.',
  mission:
    'To give African health systems a standing, multidisciplinary bench of practitioners who detect threats early, model what will contain them, advise the people who must decide, and build the tools that make the response work.',
  how: 'We do this in the open, for infectious and chronic disease alike, starting in Zambia and southern Africa and working for the whole continent.',
  values: [
    { name: 'Evidence before opinion', text: 'We follow the data, show our sources and methods, and say plainly what we do not know. When we are wrong, we correct it in public.' },
    { name: 'Independence', text: 'We answer to the evidence and to the people it affects. Our advice is not for sale, and our funding will always be declared.' },
    { name: 'Openness', text: 'Our data and our published analysis are public, with sources named, so that any ministry, student or journalist can check our numbers and build on them. Where we keep a method to ourselves, we publish the evidence that it works: how it was tested, against what, and how often it was wrong.' },
    { name: 'One team, many disciplines', text: 'Epidemiologists, clinicians, environmental specialists and engineers work side by side. Nothing is published until someone from another discipline has tried to break it.' },
    { name: 'Usefulness on the ground', text: 'We measure ourselves by whether a health worker or a decision-maker could act on what we produced this week.' },
    { name: 'Equity', text: 'Every country and every district counts. We pay most attention where the burden is heaviest and the data are thinnest.' },
  ],
};

export const nav = [
  { href: '/watch/', label: 'Watch', hint: 'Signals, diseases and readiness' },
  { href: '/breakthroughs/', label: 'Breakthroughs', hint: 'Our models and methods, on trial' },
  { href: '/models/', label: 'Model Lab', hint: 'Disease models to run, on trial' },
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
