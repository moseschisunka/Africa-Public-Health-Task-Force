# Africa Public Health Task Force

**So the next pandemic finds Africa ready.**

The website and working platform of the Africa Public Health Task Force: an independent, practitioner-led team of epidemiologists, biostatisticians, clinicians, environmental health specialists and engineers.

The site is organised around what a health system needs when something unusual starts to happen:

| | Section | What it is |
|---|---|---|
| **Detect** | `/watch/` | Surveillance desk: WHO outbreak signals, a data explorer with 47 indicators on chronic and infectious disease (filter by topic, sex, region and year), a 19-topic disease atlas, IHR readiness scores, rainfall watch and 54 country profiles. Refreshes itself daily. |
| **Understand** | `/models/` | Model Lab: interactive, experimental models (SEIR response timing, cholera with a flood, malaria effective coverage, outbreak detection). |
| **Advise** | `/briefings/`, `/advisory/` | Blog and publications, plus the advisory offer for ministries and partners. |
| | `/research/` | Research programmes and the register of publications and outputs by members. |
| **Build** | `/software/` | Surveillance, outbreak-management and facility-records software. |
| | `/task-force/`, `/join/`, `/notes/` | Member directory with individual profiles (projects, publications, notes), working groups, open seats and onboarding. |
| | `/library/` | Files, datasets, templates, images and video. |
| | `/standards/`, `/roadmap/` | How we work, data sources and freshness, and what comes next. |

Read **[docs/CONCEPT.md](docs/CONCEPT.md)** for the thinking behind the design, and **[docs/PUBLISHING.md](docs/PUBLISHING.md)** for how admins publish. Members have their own workspace with access limited to their own profile and work: see **[docs/MEMBERS.md](docs/MEMBERS.md)**.

## Run it

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run data
```

```bash
npm run build
```

`npm run data` refreshes the snapshots in `src/data/generated/` from WHO and Open-Meteo. The site builds from those snapshots, so it never breaks when a source is down.

## How it works

- **Static site ([Astro](https://astro.build)).** Pages are pre-built HTML. Charts and maps are drawn at build time as SVG, so they appear without JavaScript and cost very little data. No database or server to run, pay for or secure.
- **Self-updating data.** `.github/workflows/deploy.yml` runs daily: it fetches fresh data, commits the snapshots, rebuilds and deploys to GitHub Pages.
- **Content as files.** Briefings, members, open seats, software and library items are Markdown files in `src/content/`. Members edit them in the browser at `/admin/`; every save is a Git commit.
- **Models as functions.** Each Model Lab model is one pure function in `src/models/registry.ts`.

```
scripts/fetch-data.mjs     data pipeline (WHO GHO, WHO Disease Outbreak News, Open-Meteo)
src/data/generated/        committed data snapshots
src/content/               briefings, people, seats, models, software, library (Markdown)
src/models/registry.ts     Model Lab simulations
src/lib/                   data access, chart renderer, helpers
src/components/            map, charts, model lab, forms
src/pages/                 routes
src/site.ts                site name, navigation, working groups, contact settings
public/admin/              browser editor (Sveltia CMS)
public/uploads/            uploaded images and files
```

## Going live

1. Merge to `main`.
2. In the repository settings, open **Pages** and set **Source** to **GitHub Actions**.
3. The workflow deploys the site and then keeps it fresh every day.
4. Set `contactEmail` (or a form endpoint) in `src/site.ts` to switch on the Join and Advisory forms.

A custom domain can be added later in the same Pages settings; no code changes are needed.

## Licence

**The code is not open source.** It is public so that anyone can read it and check our work, but all rights are reserved. You may not copy, reuse, run, modify or redistribute any part of the code or the site's design without written permission from the founder. See [LICENSE](LICENSE) for the full terms and how to ask.

Published text, charts and downloadable files: CC BY 4.0, reusable with credit. Third-party data, software and fonts keep their own licences (see `/standards/`).
