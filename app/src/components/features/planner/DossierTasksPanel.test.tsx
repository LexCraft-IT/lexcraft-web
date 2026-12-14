import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const service = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('../../../services/taskService', () => ({ taskService: service }));

import { DossierTasksPanel } from './DossierTasksPanel';

afterEach(() => vi.restoreAllMocks());

describe('«Compiti» on a dossier', () => {
  it('draws the import and the quick add with keys of their own: no duplicate key on the dossier id (LC91)', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    service.list.mockResolvedValue({ today: '2026-10-20', tasks: [], truncated: false });
    render(<MemoryRouter><DossierTasksPanel dossierId="d-new" /></MemoryRouter>);
    expect(await screen.findByText('Nessun compito in questa pratica.')).toBeInTheDocument();
    expect(error.mock.calls.flat().join(' ')).not.toMatch(/same key/);
  });

  it('is a box named «Compiti» on a dossier; in a practice\'s «Quadro» it is «Da fare», a block with no box of its own (R9)', async () => {
    service.list.mockResolvedValue({ today: '2026-10-20', tasks: [], truncated: false });
    const { unmount } = render(<MemoryRouter><DossierTasksPanel dossierId="d-new" /></MemoryRouter>);
    const box = (await screen.findByRole('heading', { name: 'Compiti' })).closest('section')!;
    expect(box).toHaveClass('bg-card', 'shadow-sm');
    unmount();
    render(<MemoryRouter><DossierTasksPanel dossierId="d-new" quadro /></MemoryRouter>);
    const block = (await screen.findByRole('heading', { name: 'Da fare' })).closest('section')!;
    expect(block).not.toHaveClass('bg-card');
    expect(screen.queryByRole('heading', { name: 'Compiti' })).toBeNull();
  });
});
