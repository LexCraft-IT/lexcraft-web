import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { workService } from '../../../../services/workService';
import { fakeWorkApi } from '../__fixtures__/fakeWorkApi';
import { impegniRange, impegniRoutes, impegniUndated } from '../__fixtures__/impegni';
import { WorkImpegni } from './WorkImpegni';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());

describe('Impegni', () => {
  it('says «in arrivo»', () => {
    render(<WorkImpegni />);
    expect(screen.getByRole('heading', { name: 'Impegni' })).toBeInTheDocument();
    expect(screen.getByText(/In arrivo/)).toBeInTheDocument();
  });

  it('the client reads the interval, the undated ones and the snake_case task', async () => {
    api = fakeWorkApi(impegniRoutes);
    expect(await workService.impegni({ from: '2027-03-01', to: '2027-03-31' })).toEqual(impegniRange);
    expect(await workService.undatedImpegni()).toEqual(impegniUndated);
    const impegno = await workService.getImpegno(impegniRange.tasks[0].id);
    expect(impegno.task.planned_date).toBe('2027-03-12');
    expect(impegno.responsible?.name).toBe('Carlo Neri');
  });
});
