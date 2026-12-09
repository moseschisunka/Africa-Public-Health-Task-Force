# Publishing guide for members

Everything on the site is a file in this repository. You can publish from your browser without installing anything.

## The browser editor

1. Go to `/admin/` on the live site.
2. Sign in with GitHub. You need a GitHub account that has been added to this repository as a collaborator. If the sign-in button is not yet connected, choose **Sign in using access token** and paste a GitHub personal access token with access to this repository.
3. Pick a collection on the left and create or edit an entry.
4. Save. Your change is committed, and the site rebuilds and goes live in a few minutes.

| Collection | Use it for |
|---|---|
| **Briefings** | Blog posts: situation analyses, methods notes, policy briefs, field notes, announcements. Add a cover image, a video link and files to download. |
| **Library** | Standalone files and media: reports, datasets, slide decks, images, videos, templates. |
| **Members** | Your profile on the Task Force page. |
| **Open seats** | Roles we are recruiting for. Untick "Still open" when a seat is filled. |
| **Software** | Product pages and their stage (Concept, Prototype, Pilot, In use). |
| **Model Lab pages** | The explanation, assumptions and limitations beside each model. |

## Images, files and video

- **Images and documents** upload straight from the editor into `public/uploads/`. Keep files under about 25 MB, and compress photos before uploading: many of our readers are on mobile data.
- **Video.** Upload long recordings to YouTube or Vimeo and paste the link into the *Video link* field; the site embeds a privacy-friendly player. Short clips (under 25 MB) can be uploaded as `.mp4` files.
- **Never upload patient-identifiable information**, including photos of patients, registers or line lists with names.

## Before you publish a briefing

- Tick **Draft** while you are still writing.
- Ask a member from a different discipline to review, and add them under **Reviewers**.
- Every number needs a source. Say whether it is a reported count or a modelled estimate.
- Write for a busy district health officer: the answer first, then the evidence.
- Link to other pages on the site with root-relative links such as `/models/` or `/watch/readiness/`.

## Adding a dashboard indicator

Add one line to the `INDICATORS` list in `scripts/fetch-data.mjs` with the WHO Global Health Observatory code, then run `npm run data`. The indicator becomes available to pages and as a CSV download at `/data/<key>.csv`.

## Adding a model

1. Write a `ModelDef` in `src/models/registry.ts`: parameters, scenarios, equations and a `run()` function that returns a chart and read-outs.
2. Register it in the `models` object.
3. Add a Markdown page in `src/content/models/` whose `engine` matches the model's key, with its assumptions and limitations.

New models start as **Experimental** and move to **Reviewed** after two members have checked them.

## Corrections

Fix the page, add a dated note saying what changed, and commit. The repository history is our public corrections log.

## Members, publications and dates

- Members edit only their own profile, projects, publications and notes at `/members/`. See [MEMBERS.md](MEMBERS.md).
- Publications (papers, preprints, theses, posters, talks) go in the Publications collection and appear on `/research/` and on each listed member's profile.
- Research programmes are edited by admins in the Research programmes collection. Update the "Last updated" date whenever the text changes.
- Every chart and table prints the years its data cover, when the source last changed it and when the site retrieved it. These come from the data itself; nothing needs to be typed. `/library/#open-data` lists the status of every dataset.
- To add an indicator, add one line to `INDICATORS` in `scripts/fetch-data.mjs` and list its key under a topic in `src/lib/topics.ts`.

## Saying where a briefing applies

Every briefing and member note carries three fields that place it on the country atlas:

- **Where does this apply?** Choose *Africa-wide* or *Country-specific*.
- **Countries.** Required when the piece is country-specific. It then appears on each of those countries in the atlas, on the country profile, and under the "About" filter on the briefings page.
- **Provinces, regions or counties.** Optional. Write the names as the atlas shows them (for example `Copperbelt`). A name the atlas recognises becomes a link that opens the map on that area; any other name is shown as a plain label.

In a Markdown file the same fields look like this:

```yaml
scope: Country-specific
countries: [ZMB]
areas: [Copperbelt, Lusaka]
```

## The country atlas and its data

- Boundaries come from Natural Earth and are rebuilt by hand with `node scripts/build-geo.mjs`. Some countries have reorganised their provinces since that map was drawn.
- Population figures come from the World Bank; province-level figures come from Demographic and Health Surveys. Both refresh with `npm run data`.
- The sentences under "In plain words" and the "out of every 100" pictures are generated from those figures in `src/lib/story.ts`. Change the wording there, never by hand on a page.
