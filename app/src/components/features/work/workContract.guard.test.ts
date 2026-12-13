import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { WORK_LISTS } from '../../../types/work';

// The core answers 404 to `/work/lists/persons` (the firm's people are its members, `GET /work/members`): no source may
// name that list, and no list the page can ask for is `persons`.
const src = join(__dirname, '..', '..', '..');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

describe('the Work contract on develop', () => {
  it('has no «persons» list: the responsible is a member', () => {
    expect(WORK_LISTS as readonly string[]).not.toContain('persons');
    const found = sources(src).filter((file) => /['"`/]persons['"`/]/.test(readFileSync(file, 'utf8')));
    expect(found).toEqual([]);
  });
});
