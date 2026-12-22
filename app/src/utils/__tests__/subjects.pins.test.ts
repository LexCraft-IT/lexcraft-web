import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { CORE_SUBJECTS, SUBJECT_AREAS, SUBJECT_IDS, SUBJECTS, SUBJECTS_BY_AREA } from '../../constants/subjects';

// The subjects have one source, the core's apps/server/src/lingo/subjects.ts, copied into
// conventions/contract/pins.json by scripts/contract/build.mjs. A subject missing here would show as a blank name.
interface Pinned { areas: { id: string; label: string }[]; subjects: { id: string; label: string; area: string }[] }

function pinned(from: string): Pinned {
  for (let dir = from; ; dir = dirname(dir)) {
    const file = join(dir, 'conventions', 'contract', 'pins.json');
    if (existsSync(file)) return (JSON.parse(readFileSync(file, 'utf8')) as { study_subjects: Pinned }).study_subjects;
    if (dirname(dir) === dir) throw new Error('conventions/contract/pins.json not found above ' + from);
  }
}

describe('the subjects (web copy)', () => {
  it('are the contract’s, in its order, with their areas', () => {
    const { areas, subjects } = pinned(__dirname);
    expect(SUBJECTS).toEqual(subjects);
    expect(Object.entries(SUBJECT_AREAS)).toEqual(areas.map((area) => [area.id, area.label]));
  });

  it('are all offered by area, the bar exam’s among them', () => {
    expect(SUBJECTS_BY_AREA.flatMap((area) => area.subjects.map((s) => s.id))).toEqual(SUBJECT_IDS);
    expect(SUBJECT_IDS).toEqual(expect.arrayContaining([...CORE_SUBJECTS]));
  });
});
