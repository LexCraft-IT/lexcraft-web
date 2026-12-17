import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { WORK_LISTS } from '../../../types/work';
import { CLAIM_STATUS_LABEL, EVENT_CHANNEL_LABEL, QUOTE_DOCUMENT_STATUS_LABEL, QUOTE_STATUS_LABEL } from './workLabels';
import { DEFAULT_SIDE, PARTY_ROLE_LABEL } from './workParties';
import { STATE_LABEL } from './addebiti/addebitiFormat';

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

  // The firm's workbook (T199, core #964): every closed value the server accepts has its words, so no select shows a bare key.
  it('has the words of the values the firm\'s workbook added', () => {
    expect(Object.keys(EVENT_CHANNEL_LABEL).sort()).toEqual(['other', 'pec', 'telematic', 'unep']);
    expect(EVENT_CHANNEL_LABEL.unep).toBe('Notifica UNEP');
    expect(EVENT_CHANNEL_LABEL.other).toBe('Altro');
    expect(PARTY_ROLE_LABEL.trustee).toBe('Curatore');
    expect(DEFAULT_SIDE.trustee).toBe('neutral');
    expect(Object.keys(QUOTE_STATUS_LABEL).sort()).toEqual(['accepted', 'not_needed', 'rejected', 'sent', 'to_do']);
    expect(Object.keys(QUOTE_DOCUMENT_STATUS_LABEL).sort()).toEqual(['accepted', 'rejected', 'sent', 'to_do']);
    expect(QUOTE_DOCUMENT_STATUS_LABEL.rejected).toBe('Rifiutato');
    expect(STATE_LABEL.cancelled).toBe('Annullata');
    expect(Object.keys(CLAIM_STATUS_LABEL).sort()).toEqual(['admitted', 'closed', 'excluded', 'filed', 'late_filed', 'late_to_file', 'partly_admitted', 'to_file']);
  });
});
