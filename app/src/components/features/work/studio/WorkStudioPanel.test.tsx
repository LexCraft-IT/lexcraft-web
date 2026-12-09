import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { workService } from '../../../../services/workService';
import { fakeWorkApi } from '../__fixtures__/fakeWorkApi';
import { studioRoutes } from '../__fixtures__/studio';
import { WorkStudioPanel } from './WorkStudioPanel';

let api: ReturnType<typeof fakeWorkApi> | null = null;
afterEach(() => api?.restore());

describe('Studio e persone', () => {
  it('says «in arrivo»', () => {
    render(<WorkStudioPanel />);
    expect(screen.getByRole('heading', { name: 'Studio e persone' })).toBeInTheDocument();
    expect(screen.getByText(/In arrivo/)).toBeInTheDocument();
  });

  it('the client reads the members and the groups', async () => {
    api = fakeWorkApi(studioRoutes);
    expect((await workService.members()).length).toBe(3);
    expect((await workService.groups())[0].name).toBe('Contenzioso');
  });
});
