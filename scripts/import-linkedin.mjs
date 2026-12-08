#!/usr/bin/env node
/*
 * Rebuilds data/profile.json from LinkedIn's official "Get a copy of your data" export.
 *
 *   npm run sync -- "C:\path\to\unzipped\linkedin-export"
 *
 * Reads (any that exist): Profile.csv, Positions.csv, Education.csv, Skills.csv, Certifications.csv
 * Never touches fields LinkedIn does not provide (email, links, photo, projects, tags, ...).
 * Only these five files are read. Nothing else in the export (messages, connections, ...) is used.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const profilePath = join(root, 'data', 'profile.json');
const dir = process.argv[2];

if (!dir) {
  console.error('Usage: npm run sync -- "<folder with the unzipped LinkedIn export>"');
  process.exit(1);
}

/* ---- minimal RFC-4180 CSV parser (quotes, doubled quotes, newlines inside fields) ---- */
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = ''; rows.push(row); row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((v) => v.trim() !== ''));
  if (!head) return [];
  const keys = head.map((h) => h.trim().toLowerCase());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function toISO(value) {
  if (!value) return null;
  const year = value.match(/\b(19|20)\d{2}\b/);
  if (!year) return null;
  const m = MONTHS.findIndex((n) => value.toLowerCase().includes(n));
  return m < 0 ? year[0] : `${year[0]}-${String(m + 1).padStart(2, '0')}`;
}

const lines = (text) => text.split(/\r?\n+/).map((l) => l.replace(/^\s*[•\-–*·]+\s*/, '').trim()).filter(Boolean);
// Tolerant comparison: ignores case, spacing and hyphen/en-dash/em-dash differences.
const norm = (s = '') => s.toLowerCase().replace(/[-–—]/g, '-').replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ').trim();
const same = (a, b) => norm(a) === norm(b);

async function read(name) {
  try {
    const rows = parseCSV(await readFile(join(dir, name), 'utf8'));
    console.log(`✓ ${name}: ${rows.length} row(s)`);
    return rows;
  } catch {
    console.log(`- ${name}: not found, skipped`);
    return null;
  }
}

const profile = JSON.parse(await readFile(profilePath, 'utf8'));
const [prof, positions, education, skills, certs] = await Promise.all(
  ['Profile.csv', 'Positions.csv', 'Education.csv', 'Skills.csv', 'Certifications.csv'].map(read),
);

if (prof?.[0]) {
  const p = prof[0];
  const name = [p['first name'], p['last name']].filter(Boolean).join(' ');
  if (name) profile.basics.name = name;
  if (p.headline) profile.basics.label = p.headline;
  if (p.summary) profile.basics.summary = lines(p.summary);
  if (p['geo location']) profile.basics.location = p['geo location'];
}

if (positions?.length) {
  const old = profile.experience ?? [];
  profile.experience = positions
    .map((r) => {
      const start = toISO(r['started on']);
      // Same company and (same title OR same start date) = the same role, so keep its tags/type.
      const prev = old.find((o) => same(o.company, r['company name']) && (same(o.title, r.title) || (start && o.start === start)));
      return {
        title: r.title,
        company: r['company name'],
        ...(r.location || prev?.location ? { location: r.location || prev.location } : {}),
        start,
        end: toISO(r['finished on']),
        type: prev?.type ?? 'work',
        tags: prev?.tags ?? [],
        highlights: r.description ? lines(r.description) : (prev?.highlights ?? []),
      };
    })
    .sort((a, b) => (b.start ?? '').localeCompare(a.start ?? ''));
}

if (education?.length) {
  const old = profile.education ?? [];
  profile.education = education.map((r) => {
    const prev = old.find((o) => same(o.school, r['school name']) && same(o.degree, r['degree name']));
    const extra = [r.activities, r.notes].filter(Boolean).flatMap(lines);
    return {
      degree: r['degree name'] || prev?.degree || '',
      school: r['school name'],
      start: toISO(r['start date']),
      end: toISO(r['end date']),
      highlights: extra.length ? extra : (prev?.highlights ?? []),
    };
  });
}

if (certs?.length) {
  profile.certifications = certs.map((r) => ({
    title: r.name,
    issuer: r.authority,
    ...(r.url ? { url: r.url } : {}),
  }));
}

if (skills?.length) {
  // Keep the curated grouping; park any skill LinkedIn has that no group contains.
  const have = new Set(profile.skills.flatMap((g) => g.items.map((s) => s.toLowerCase())));
  const fresh = skills.map((r) => r.name).filter((n) => n && !have.has(n.toLowerCase()));
  if (fresh.length) {
    const group = profile.skills.find((g) => g.group === 'More from LinkedIn');
    if (group) group.items.push(...fresh);
    else profile.skills.push({ group: 'More from LinkedIn', items: fresh });
    console.log(`+ ${fresh.length} new skill(s): ${fresh.join(', ')}`);
  }
}

await writeFile(profilePath, `${JSON.stringify(profile, null, 2)}\n`);
console.log('\nUpdated data/profile.json. Review it with `git diff`, then commit and push to publish.');
