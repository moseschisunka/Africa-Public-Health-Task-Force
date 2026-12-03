import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const md = (dir: string) => glob({ pattern: '**/*.{md,mdx}', base: `./src/content/${dir}` });
const groupId = z.enum(['surveillance', 'modelling', 'clinical', 'environment', 'engineering', 'policy']);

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
  }),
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
    founder: z.boolean().default(false),
    order: z.number().default(100),
  }),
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
    repo: z.string().url().optional(),
    demo: z.string().url().optional(),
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
    licence: z.string().default('CC BY 4.0'),
  }),
});

export const collections = { briefings, people, seats, models, software, library };
