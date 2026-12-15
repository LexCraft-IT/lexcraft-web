import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { appStore } from '../../store/useAppStore';
import { DossierModal } from './DossierModal';
import { sectionStore } from '../../features/sections/useSection';

// The surface the page runs on: the web unless a test says the app.
const here = vi.hoisted(() => ({ inApp: false }));
vi.mock('../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => here.inApp, useDesktopAppAnswer: () => here.inApp, desktopAppAnswer: () => Promise.resolve(here.inApp), _resetInDesktopAppForTests: () => {} }));

afterEach(() => {
  here.inApp = false;
  sectionStore.setState({ section: 'opus', dossierKind: 'lavoro' });
});

async function create(name: string) {
  const createDossier = vi.fn().mockResolvedValue('new-id');
  appStore.setState({ createDossier });
  render(<DossierModal isOpen onClose={() => {}} />);
  // Each surface keeps one kind (G-775, G-776): there is nothing to choose.
  expect(screen.queryByRole('radio')).toBeNull();
  fireEvent.change(screen.getByPlaceholderText('Nome della pratica…'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: 'Crea' }));
  return createDossier;
}

describe('DossierModal — the surface decides the kind of a new dossier (G-775, G-776)', () => {
  it('creates a dossier di studio on the web, from any section', async () => {
    sectionStore.setState({ section: 'opus', dossierKind: 'lavoro' });
    const createDossier = await create('GDPR');
    await waitFor(() => expect(createDossier).toHaveBeenCalledWith('GDPR', undefined, 'studio'));
  });

  it('creates a practice (di lavoro) in the app, from any section', async () => {
    here.inApp = true;
    sectionStore.setState({ section: 'gymnasium', dossierKind: 'studio' });
    const createDossier = await create('Pratica');
    await waitFor(() => expect(createDossier).toHaveBeenCalledWith('Pratica', undefined, 'lavoro'));
  });
});

describe('DossierModal — opens on the form (B7)', () => {
  it('is «Nuova pratica», with the name field focused and no step before it', async () => {
    appStore.setState({ createDossier: vi.fn().mockResolvedValue('id') });
    render(<DossierModal isOpen onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Nuova pratica' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Crea una pratica/ })).toBeNull();
    await waitFor(() => expect(screen.getByPlaceholderText('Nome della pratica…')).toHaveFocus());
  });
});
