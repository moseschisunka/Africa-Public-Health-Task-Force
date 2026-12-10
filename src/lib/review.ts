/**
 * Review status, worked out from the content rather than typed in by hand.
 *
 * Every member profile records a working group. A piece counts as reviewed by a
 * second discipline only when a named reviewer belongs to a working group that
 * none of its authors belong to. Authors cannot review their own work, and a
 * reviewer who is not a member must be named with their organisation.
 *
 * Levels, strongest first:
 *   external  at least one named reviewer from outside the task force
 *   cross     a member from a working group none of the authors belong to
 *   same      reviewed only by members who share an author's working group
 *   none      no one besides the authors has reviewed it
 */
import { groups } from '../site';

export type ReviewLevel = 'external' | 'cross' | 'same' | 'none';

export interface ReviewFields {
  authors: string[];
  reviewers: string[];
  externalReviewers: { name: string; affiliation: string; discipline?: string }[];
  reviewedOn?: Date;
  updated?: Date;
}

interface Person { id: string; data: { name: string; group: string } }

export interface ReviewStatus {
  level: ReviewLevel;
  /** Short label for a badge. */
  label: string;
  /** One sentence for readers, naming who reviewed and from which working group. */
  detail: string;
  reviewedOn?: Date;
  /** The piece was changed after it was reviewed. */
  changedSince: boolean;
}

export const REVIEW_LEVELS: { id: ReviewLevel; label: string; meaning: string }[] = [
  { id: 'external', label: 'Independent review', meaning: 'Someone outside the task force, named with their organisation, has reviewed it.' },
  { id: 'cross', label: 'Second-discipline review', meaning: 'A member from a working group none of the authors belong to has reviewed it.' },
  { id: 'same', label: 'Same-discipline review', meaning: 'A member has reviewed it, but from the same working group as an author. A second discipline has not yet read it.' },
  { id: 'none', label: 'Not yet reviewed', meaning: 'Only its authors have worked on it so far.' },
];

const groupName = (id: string) => groups.find((g) => g.id === id)?.name ?? id;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/**
 * Work out a piece's review status. Throws, and so stops the build, when a reviewer
 * is not a member or is also an author, so a mistake in the editor cannot publish
 * a false claim.
 */
export function reviewStatus(d: ReviewFields, people: Person[], where: string): ReviewStatus {
  const find = (id: string) => people.find((p) => p.id === id);
  for (const id of d.reviewers) {
    if (!find(id)) throw new Error(`${where}: reviewer "${id}" is not a member. Add their profile first, or list them under externalReviewers.`);
    if (d.authors.includes(id)) throw new Error(`${where}: "${id}" is an author and cannot also be its reviewer.`);
  }
  const authorGroups = new Set(d.authors.map((id) => find(id)?.data.group).filter(Boolean) as string[]);
  const members = d.reviewers.map((id) => find(id)!);
  const cross = members.filter((m) => authorGroups.size > 0 && !authorGroups.has(m.data.group));
  const same = members.filter((m) => !cross.includes(m));
  const changedSince = Boolean(d.reviewedOn && d.updated && +d.updated > +d.reviewedOn);
  const base = { reviewedOn: d.reviewedOn, changedSince };

  const named = [
    ...d.externalReviewers.map((r) => `${r.name} (${r.affiliation}${r.discipline ? `, ${r.discipline}` : ''})`),
    ...members.map((m) => `${m.data.name} (${groupName(m.data.group)})`),
  ];
  const by = `Reviewed by ${list(named)}.`;

  if (d.externalReviewers.length > 0) return { ...base, level: 'external', label: 'Independent review', detail: by };
  if (cross.length > 0) return { ...base, level: 'cross', label: 'Second-discipline review', detail: by };
  if (same.length > 0) {
    const note = authorGroups.size === 0 ? 'The authors’ working group is not recorded, so a second discipline cannot be confirmed.' : 'A member from a different working group has not yet reviewed it.';
    return { ...base, level: 'same', label: 'Same-discipline review', detail: `${by} ${note}` };
  }
  return { ...base, level: 'none', label: 'Not yet reviewed', detail: 'No one besides its authors has reviewed it yet.' };
}
