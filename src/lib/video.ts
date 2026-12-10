/**
 * YouTube links, as editors paste them, turned into what a page needs.
 * Accepts watch, short (youtu.be), Shorts, live and embed links.
 */
const YT = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/;

/** The 11-character video id, or null when the link is not a YouTube video. */
export function ytId(url: string | undefined): string | null {
  return YT.exec(url ?? '')?.[1] ?? null;
}

/** The player, in YouTube's privacy-enhanced mode: no cookies until the visitor presses play. */
export const ytEmbed = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`;
export const ytWatch = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/** The four series, in the order a new visitor should meet them, with what each is for. */
export const series = [
  { id: 'Concept breakdowns', slug: 'concepts', blurb: 'The big ideas of public health explained simply: what an outbreak is, how surveillance works, why a number can mislead.' },
  { id: 'Our methods', slug: 'methods', blurb: 'How our software and models work, what they assume and how we test them, shown on screen.' },
  { id: 'Health conditions', slug: 'conditions', blurb: 'Plain-language explainers on infectious and chronic diseases: how they spread or develop, who is at risk, and what helps.' },
  { id: 'Climate and health', slug: 'climate', blurb: 'How heat, floods, drought and a changing climate reach our bodies, our clinics and our communities, and what we can do.' },
] as const;

export const pillars = ['Climate', 'Infectious disease', 'Chronic disease'] as const;
export const audiences = ['Everyone', 'Health workers', 'Researchers and partners'] as const;
