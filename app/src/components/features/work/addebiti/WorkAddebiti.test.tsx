import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WorkConflictError, workService } from '../../../../services/workService';
import { fakeWorkApi } from '../__fixtures__/fakeWorkApi';
import { addebitiRoutes, feeDraft, feeIssued } from '../__fixtures__/addebiti';
import { WorkAddebitiSection, WorkCompensiView, WorkDaFatturareView } from './index';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());

describe('Addebiti e incassi, Da fatturare, Compensi', () => {
  it.each([
    ['Addebiti e incassi', <WorkAddebitiSection key="a" practice="P-001" />],
    ['Da fatturare', <WorkDaFatturareView key="d" />],
    ['Compensi', <WorkCompensiView key="c" />],
  ])('%s says «in arrivo»', (name, element) => {
    render(element);
    expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    expect(screen.getByText(/In arrivo/)).toBeInTheDocument();
  });

  it('the client: issuing a draft with something missing says what, and a reopen refused says why', async () => {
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
