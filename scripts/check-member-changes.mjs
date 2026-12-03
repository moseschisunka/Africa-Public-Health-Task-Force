#!/usr/bin/env node
/**
 * Gatekeeper for the member workspace.
 *
 * Members save to the "members" branch. Before anything reaches the live site,
 * this script compares that branch with main and allows the change only if the
 * person who pushed it touched nothing but their own content:
 *
 *   src/content/people/<their id>.md     their profile (admin-only fields unchanged)
 *   src/content/projects/*.md            where owner is their id
 *   src/content/notes/*.md               where owner is their id
 *   src/content/publications/*.md        where they are listed in members
 *   public/uploads/members/**            uploaded files (added or replaced, size-limited)
 *
 * Admins (access: admin in their profile) are not restricted.
 *
 *   node scripts/check-member-changes.mjs --actor <github username> [--base origin/main] [--head HEAD]
 *
 * Exits 0 when every change is allowed, 1 otherwise, printing one line per problem.
 */
import { execFileSync } from 'node:child_process';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const actor = (arg('actor', process.env.GITHUB_ACTOR) ?? '').toLowerCase();
const base = arg('base', 'origin/main');
const head = arg('head', 'HEAD');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const show = (ref, file) => {
  try {
    return execFileSync('git', ['show', `${ref}:${file}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
};

/** Minimal front-matter reader: top-level scalars and lists are all we need. */
function frontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text ?? '');
  const out = {};
  if (!m) return out;
  let key = null;
  for (const line of m[1].split(/\r?\n/)) {
    const top = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (top) {
      key = top[1];
      const v = top[2].trim();
      if (v === '') out[key] = [];
      else if (v.startsWith('[')) out[key] = v.replace(/^\[|\]$/g, '').split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
      else out[key] = v.replace(/\s+#.*$/, '').replace(/^["']|["']$/g, '');
    } else if (key && /^\s+-\s+/.test(line) && Array.isArray(out[key])) {
      out[key].push(line.replace(/^\s+-\s+/, '').trim().replace(/^["']|["']$/g, ''));
    }
  }
  return out;
}
const scalar = (v) => (Array.isArray(v) ? JSON.stringify(v) : String(v ?? ''));

// Who is pushing? Identity always comes from main, so nobody can grant themselves access on the members branch.
const people = git('ls-tree', '-r', '--name-only', base, 'src/content/people/').split('\n').filter((f) => f.endsWith('.md'));
let me = null;
for (const file of people) {
  const fm = frontMatter(show(base, file));
  if ((fm.github ?? '').toLowerCase() === actor && actor) me = { id: file.split('/').pop().replace(/\.md$/, ''), access: fm.access ?? 'member' };
}

const problems = [];
const changes = git('diff', '--name-status', '--no-renames', `${base}...${head}`).split('\n').filter(Boolean).map((l) => {
  const [status, ...rest] = l.split('\t');
  return { status, file: rest.join('\t') };
});

if (!changes.length) {
  console.log('No changes to check.');
  process.exit(0);
}
if (!me) {
  console.error(`✗ ${actor || 'This account'} is not linked to a member profile. An admin must set "github: ${actor}" on the profile first.`);
  process.exit(1);
}
if (me.access === 'admin') {
  console.log(`✓ ${actor} is an admin (${me.id}); ${changes.length} change(s) allowed.`);
  process.exit(0);
}

const LOCKED = ['github', 'access', 'role', 'group', 'founder', 'order', 'joined'];
const MAX_UPLOAD = 8 * 1024 * 1024;
const UPLOAD_OK = /\.(jpe?g|png|webp|gif|pdf|csv|xlsx?|docx?|pptx?|txt|mp4|webm)$/i;

for (const { status, file } of changes) {
  const before = frontMatter(show(base, file));
  const after = status === 'D' ? null : frontMatter(show(head, file));
  let m;
  if ((m = /^src\/content\/people\/([^/]+)\.md$/.exec(file))) {
    if (m[1] !== me.id) problems.push(`${file}: you can only edit your own profile (${me.id}).`);
    else if (status !== 'M') problems.push(`${file}: a profile can be edited, not created or deleted, from the member workspace.`);
    else for (const k of LOCKED) if (scalar(before[k]) !== scalar(after[k])) problems.push(`${file}: "${k}" can only be changed by an admin.`);
  } else if ((m = /^src\/content\/(projects|notes)\/[^/]+\.md$/.exec(file))) {
    if (status !== 'A' && before.owner !== me.id) problems.push(`${file}: this ${m[1] === 'notes' ? 'note' : 'project'} belongs to ${before.owner}.`);
    if (after && after.owner !== me.id) problems.push(`${file}: owner must be your own member ID (${me.id}).`);
  } else if (/^src\/content\/publications\/[^/]+\.md$/.test(file)) {
    const mine = (fm) => [].concat(fm.members ?? []).includes(me.id);
    if (status !== 'A' && !mine(before)) problems.push(`${file}: you are not listed as an author of this publication.`);
    if (after && !mine(after)) problems.push(`${file}: the members list must include your own ID (${me.id}).`);
  } else if (/^public\/uploads\/members\//.test(file)) {
    if (status === 'D') continue;
    if (!UPLOAD_OK.test(file)) problems.push(`${file}: this file type is not allowed.`);
    else if (Number(git('cat-file', '-s', `${head}:${file}`)) > MAX_UPLOAD) problems.push(`${file}: larger than 8 MB.`);
  } else {
    problems.push(`${file}: only admins can change this part of the site.`);
  }
}

if (problems.length) {
  console.error(`✗ ${problems.length} change(s) by ${actor} (${me.id}) are not allowed:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`✓ ${changes.length} change(s) by ${actor} (${me.id}) are within their own content.`);
