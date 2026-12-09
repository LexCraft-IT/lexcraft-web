import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WorkConflictError, workService } from '../../../services/workService';
import { WorkImpegni } from './impegni';
import { WorkStudioPanel } from './studio';
import { WorkRubricaView } from './rubrica';
import { WorkPartiSection } from './parti';
import { WorkOreView, WorkTempoSection } from './tempo';
import { WorkAddebitiSection, WorkCompensiView, WorkDaFatturareView } from './addebiti';
import { WorkExcelPanel } from './excel';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import { impegniRoutes, impegniUndated, impegniRange } from './__fixtures__/impegni';
import { studioRoutes } from './__fixtures__/studio';
import { rubricaRoutes } from './__fixtures__/rubrica';
import { tempoRoutes, entryExpense, entryTime } from './__fixtures__/tempo';
import { addebitiRoutes, feeDraft, feeIssued } from './__fixtures__/addebiti';

// The areas of Work wait empty (phase 0 of the Work UI plan), each in its folder; the fixtures of each area answer the
// client by the contract's own shapes, so every area can test itself alone.
let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());

describe('the areas of Work, empty', () => {
  it.each([
    ['Impegni', <WorkImpegni key="i" />],
    ['Studio e persone', <WorkStudioPanel key="s" />],
    ['Rubrica', <WorkRubricaView key="r" />],
    ['Parti', <WorkPartiSection key="p" practice="P-001" />],
    ['Tempo e spese', <WorkTempoSection key="t" practice="P-001" />],
    ['Ore', <WorkOreView key="o" />],
    ['Addebiti e incassi', <WorkAddebitiSection key="a" practice="P-001" />],
    ['Da fatturare', <WorkDaFatturareView key="d" />],
    ['Compensi', <WorkCompensiView key="c" />],
    ['Excel', <WorkExcelPanel key="e" />],
  ])('%s says «in arrivo»', (name, element) => {
    render(element);
    expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    expect(screen.getByText(/In arrivo/)).toBeInTheDocument();
  });
});

describe('the client against the fixtures of each area', () => {
  it('impegni: the interval, the undated ones, and the snake_case task', async () => {
    api = fakeWorkApi(impegniRoutes);
    expect(await workService.impegni({ from: '2027-03-01', to: '2027-03-31' })).toEqual(impegniRange);
    expect(await workService.undatedImpegni()).toEqual(impegniUndated);
    const impegno = await workService.getImpegno(impegniRange.tasks[0].id);
    expect(impegno.task.planned_date).toBe('2027-03-12');
    expect(impegno.responsible?.name).toBe('Carlo Neri');
  });

  it('studio, rubrica: members, groups and subjects', async () => {
    api = fakeWorkApi({ ...studioRoutes, ...rubricaRoutes });
    expect((await workService.members()).length).toBe(3);
    expect((await workService.groups())[0].name).toBe('Contenzioso');
    expect((await workService.subjectDuplicates())[0].by).toBe('same_name');
  });

  it('tempo: an entry on an issued document is refused by name', async () => {
    api = fakeWorkApi(tempoRoutes);
    expect((await workService.entries({ practice: 'P-001' })).entries).toHaveLength(2);
    expect((await workService.hoursView({ from: '2027-03-01', to: '2027-03-07' })).totalMinutes).toBe(90);
    await expect(workService.updateEntry(entryExpense.id, { description: 'x', version: 1 })).rejects.toMatchObject({ code: 'entry_billed', stale: false });
    expect((await workService.updateEntry(entryTime.id, { minutes: 60, version: 1 })).id).toBe(entryTime.id);
  });

  it('addebiti: issuing a draft with something missing says what, and a reopen refused says why', async () => {
    api = fakeWorkApi(addebitiRoutes);
    const issue = workService.issueFeeDocument(feeDraft.id, { version: 1, issuedOn: '2027-03-10' });
    await expect(issue).rejects.toBeInstanceOf(WorkConflictError);
    await expect(issue).rejects.toMatchObject({ code: 'fee_document_incomplete', missing: ['recipient', 'reason'] });
    await expect(workService.reopenFeeDocument(feeIssued.id, 1)).rejects.toMatchObject({ code: 'fee_document_collected' });
    expect((await workService.practiceAccounts('P-001')).accounts.outstandingCents).toBe(60000);
    expect((await workService.toBillView()).totalCents).toBe(22500);
    expect((await workService.feesView({ months: 4 })).months).toHaveLength(4);
    expect((await workService.collections()).totalCents).toBe(40000);
  });
});
