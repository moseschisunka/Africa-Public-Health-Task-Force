import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const md = (dir: string) => glob({ pattern: '**/*.{md,mdx}', base: `./src/content/${dir}` });
const groupId = z.enum(['surveillance', 'modelling', 'clinical', 'environment', 'engineering', 'policy']);

/**
 * Where a piece of writing applies. Authors choose whether it is about the whole
 * continent or about named countries, and may add provinces, regions or counties.
 * Countries are ISO3 codes ("ZMB"); areas are names as shown on the country atlas.
 */
const coverage = {
  scope: z.enum(['Africa-wide', 'Country-specific']).default('Africa-wide'),
  countries: z.array(z.string().length(3).transform((s) => s.toUpperCase())).default([]),
  areas: z.array(z.string()).default([]),
};
const needsCountry = (d: { scope: string; countries: string[] }) => d.scope !== 'Country-specific' || d.countries.length > 0;
const needsCountryMsg = { message: 'Choose at least one country, or set the scope to Africa-wide.', path: ['countries'] };

/** Blog and publications: analysis, methods notes, field notes, policy briefs, announcements. */
const briefings = defineCollection({
  loader: md('briefings'),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    type: z.enum(['Situation analysis', 'Methods note', 'Policy brief', 'Field note', 'Announcement']),
    authors: z.array(z.string()).default([]),
    reviewers: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
    cover: z.string().optional(),
    coverAlt: z.string().optional(),
    video: z.string().url().optional(),
    attachments: z.array(z.object({ label: z.string(), file: z.string() })).default([]),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
    ...coverage,
  }).refine(needsCountry, needsCountryMsg),
});

const people = defineCollection({
  loader: md('people'),
  schema: z.object({
    name: z.string(),
    role: z.string(),
    discipline: z.string(),
    group: groupId,
    country: z.string().optional(),
    photo: z.string().optional(),
    credentials: z.string().optional(),
    links: z.array(z.object({ label: z.string(), url: z.string().url() })).default([]),
    /** One line under the name on the profile, in the member's own words. */
    headline: z.string().optional(),
    skills: z.array(z.string()).default([]),
    interests: z.array(z.string()).default([]),
    languages: z.array(z.string()).default([]),
    /** Shown as "Open to" on the profile: collaborations, consulting, speaking, mentoring. */
    openTo: z.array(z.string()).default([]),
    orcid: z.string().optional(),
    /** --- Set by admins only. The member workspace cannot change the fields below. --- */
    /** GitHub username that may edit this profile from the member workspace. */
    github: z.string().optional(),
    access: z.enum(['admin', 'member']).default('member'),
    joined: z.coerce.date().optional(),
    founder: z.boolean().default(false),
    order: z.number().default(100),
  }),
});

/** Research outputs by members: papers, preprints, theses, reports, posters, talks, datasets. */
const publications = defineCollection({
  loader: md('publications'),
  schema: z.object({
    title: z.string(),
    type: z.enum(['Journal article', 'Preprint', 'Thesis', 'Report', 'Conference paper', 'Poster', 'Talk', 'Book chapter', 'Dataset', 'Protocol']),
    status: z.enum(['Published', 'Accepted', 'Under review', 'In preparation']).default('Published'),
    date: z.coerce.date(),
    /** Members who are authors (ids from the people collection). */
    members: z.array(z.string()).default([]),
    /** The full author list as it appears on the publication. */
    authorLine: z.string(),
    venue: z.string().optional(),
    doi: z.string().optional(),
    url: z.string().url().optional(),
    file: z.string().optional(),
    topics: z.array(z.string()).default([]),
    programme: z.string().optional(),
    /** True when the work was done under the task force's name; false for a member's own prior work. */
    taskForce: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

/** Research programmes: the questions the task force is organising work around. */
const programmes = defineCollection({
  loader: md('programmes'),
  schema: z.object({
    title: z.string(),
    question: z.string(),
    group: groupId,
    stage: z.enum(['Proposed', 'Recruiting collaborators', 'Active', 'Reporting']),
    lead: z.string().optional(),
    started: z.coerce.date().optional(),
    updated: z.coerce.date(),
    links: z.array(z.object({ label: z.string(), href: z.string() })).default([]),
    order: z.number().default(100),
  }),
});

/** Portfolio projects that members show on their own profiles. */
const projects = defineCollection({
  loader: md('projects'),
  schema: z.object({
    title: z.string(),
    owner: z.string(),
    summary: z.string(),
    role: z.string().optional(),
    kind: z.enum(['Research', 'Software', 'Field work', 'Teaching', 'Data', 'Community']),
    status: z.enum(['Ongoing', 'Completed', 'Paused']).default('Ongoing'),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    cover: z.string().optional(),
    url: z.string().url().optional(),
    repo: z.string().url().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

/** Members' own posts. Personal views, published under the member's name, not task force positions. */
const notes = defineCollection({
  loader: md('notes'),
  schema: z.object({
    title: z.string(),
    owner: z.string(),
    summary: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    cover: z.string().optional(),
    coverAlt: z.string().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
    ...coverage,
  }).refine(needsCountry, needsCountryMsg),
});

/** Open seats: roles the task force is recruiting for. */
const seats = defineCollection({
  loader: md('seats'),
  schema: z.object({
    title: z.string(),
    group: groupId,
    commitment: z.string().default('Volunteer, a few hours a week'),
    open: z.boolean().default(true),
    order: z.number().default(100),
  }),
});

const models = defineCollection({
  loader: md('models'),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    /** Key of the simulation in src/models/registry.ts */
    engine: z.string(),
    disease: z.string(),
    status: z.enum(['Experimental', 'Under review', 'Reviewed']).default('Experimental'),
    version: z.string().default('0.1'),
    updated: z.coerce.date(),
    authors: z.array(z.string()).default([]),
    question: z.string(),
    assumptions: z.array(z.string()).default([]),
    limitations: z.array(z.string()).default([]),
    order: z.number().default(100),
  }),
});

const software = defineCollection({
  loader: md('software'),
  schema: z.object({
    name: z.string(),
    summary: z.string(),
    category: z.enum(['Disease surveillance', 'Disease management', 'Hospital records', 'Analytics']),
    stage: z.enum(['Concept', 'Prototype', 'Pilot', 'In use']),
    users: z.string(),
    features: z.array(z.string()).default([]),
    stack: z.array(z.string()).default([]),
    /** Where the product itself lives (its own website or app). We link out; we do not host products on this site. */
    home: z.string().url().optional(),
    repo: z.string().url().optional(),
    demo: z.string().url().optional(),
    /** Where a visitor can run the tool on their own data. */
    try: z.string().url().optional(),
    /** Why the tool is needed: what makes it urgent, and what is at stake. Shown at the top of its card. */
    urgent: z.string().optional(),
    important: z.string().optional(),
    needSource: z.object({ label: z.string(), url: z.string().url() }).optional(),
    updated: z.coerce.date().optional(),
    order: z.number().default(100),
  }),
});

/** Files and media: reports, datasets, slide decks, videos, images. */
const library = defineCollection({
  loader: md('library'),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    kind: z.enum(['Report', 'Dataset', 'Slides', 'Video', 'Image', 'Template', 'Code']),
    file: z.string().optional(),
    url: z.string().url().optional(),
    authors: z.array(z.string()).default([]),
    updated: z.coerce.date().optional(),
    licence: z.string().default('CC BY 4.0'),
  }),
});

export const collections = { briefings, people, seats, models, software, library, publications, programmes, projects, notes };
