import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { workService } from '../../../../services/workService';
import { fakeWorkApi } from '../__fixtures__/fakeWorkApi';
import { entryExpense, entryTime, tempoRoutes } from '../__fixtures__/tempo';
import { WorkOreView, WorkTempoSection } from './index';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());

describe('Tempo e spese, Ore', () => {
  it.each([
    ['Tempo e spese', <WorkTempoSection key="t" practice="P-001" />],
    ['Ore', <WorkOreView key="o" />],
  ])('%s says «in arrivo»', (name, element) => {
    render(element);
    expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    expect(screen.getByText(/In arrivo/)).toBeInTheDocument();
  });

  it('the client: an entry on an issued document is refused by name', async () => {
    api = fakeWorkApi(tempoRoutes);
    expect((await workService.entries({ practice: 'P-001' })).entries).toHaveLength(2);
    expect((await workService.hoursView({ from: '2027-03-01', to: '2027-03-07' })).totalMinutes).toBe(90);
    await expect(workService.updateEntry(entryExpense.id, { description: 'x', version: 1 })).rejects.toMatchObject({ code: 'entry_billed', stale: false });
    expect((await workService.updateEntry(entryTime.id, { minutes: 60, version: 1 })).id).toBe(entryTime.id);
  });
});
