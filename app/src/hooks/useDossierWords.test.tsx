import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, renderHook, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DOSSIER_WORDS } from '../constants/dossierWords';
import { useDossierWords } from './useDossierWords';
import { PracticeDossierPicker } from '../components/features/practice/PracticeDossierPicker';

const surface = vi.hoisted(() => ({ value: undefined as 'web' | 'app' | undefined }));
vi.mock('./useSurface', () => ({ useSurface: () => surface.value }));

afterEach(() => { surface.value = undefined; });

describe('useDossierWords (G-775; R5, G-812)', () => {
  it('says «dossier» on the web and until the surface is known, «pratica» in the app', () => {
    expect(renderHook(() => useDossierWords()).result.current).toBe(DOSSIER_WORDS.web);
    surface.value = 'web';
    expect(renderHook(() => useDossierWords()).result.current).toBe(DOSSIER_WORDS.web);
    surface.value = 'app';
    expect(renderHook(() => useDossierWords()).result.current).toBe(DOSSIER_WORDS.app);
  });

  it('every word of one surface names its own place and never the other', () => {
    // A word that takes a name or a count is said with one. «Creato «X»…» names the place by its gender alone.
    const said = (word: string | ((given: never) => string)) => (typeof word === 'function' ? word('X' as never) : word);
    for (const [key, word] of Object.entries(DOSSIER_WORDS.web)) {
      if (!['createdWith', 'it', 'fromRecent', 'created'].includes(key)) expect(said(word)).toMatch(/dossier/i);
      expect(said(word)).not.toMatch(/pratic/i);
    }
    for (const [key, word] of Object.entries(DOSSIER_WORDS.app)) {
      if (!['createdWith', 'it', 'fromRecent', 'created'].includes(key)) expect(said(word)).toMatch(/pratic/i);
      expect(said(word)).not.toMatch(/dossier/i);
    }
    expect(DOSSIER_WORDS.web.createdWith('X')).toBe('Creato «X» con la voce');
    expect(DOSSIER_WORDS.app.createdWith('X')).toBe('Creata «X» con la voce');
    expect(Object.keys(DOSSIER_WORDS.app)).toEqual(Object.keys(DOSSIER_WORDS.web));
  });

  it('the choice of the table reads them: «Aggiungi a una pratica» in the app, «Aggiungi a un dossier» on the web', () => {
    surface.value = 'app';
    const { unmount } = render(<MemoryRouter><PracticeDossierPicker isOpen onPick={() => {}} onClose={() => {}} /></MemoryRouter>);
    expect(screen.getByRole('dialog', { name: 'Aggiungi a una pratica' })).toBeInTheDocument();
    expect(screen.getByText('Nessuna pratica presente.')).toBeInTheDocument();
    unmount();
    surface.value = 'web';
    render(<MemoryRouter><PracticeDossierPicker isOpen onPick={() => {}} onClose={() => {}} /></MemoryRouter>);
    expect(screen.getByRole('dialog', { name: 'Aggiungi a un dossier' })).toBeInTheDocument();
    expect(screen.getByText('Nessun dossier presente.')).toBeInTheDocument();
  });
});
