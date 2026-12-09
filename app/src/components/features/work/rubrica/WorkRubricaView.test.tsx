import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { workService } from '../../../../services/workService';
import { fakeWorkApi } from '../__fixtures__/fakeWorkApi';
import { rubricaRoutes } from '../__fixtures__/rubrica';
import { WorkRubricaView } from './WorkRubricaView';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());

describe('Rubrica', () => {
  it('says «in arrivo»', () => {
    render(<WorkRubricaView />);
    expect(screen.getByRole('heading', { name: 'Rubrica' })).toBeInTheDocument();
    expect(screen.getByText(/In arrivo/)).toBeInTheDocument();
  });

  it('the client reads the duplicates', async () => {
    api = fakeWorkApi(rubricaRoutes);
    expect((await workService.subjectDuplicates())[0].by).toBe('same_name');
  });
});
