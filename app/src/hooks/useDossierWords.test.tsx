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
    for (const word of Object.values(DOSSIER_WORDS.web)) {
      expect(word).toMatch(/dossier/i);
      expect(word).not.toMatch(/pratic/i);
    }
    for (const word of Object.values(DOSSIER_WORDS.app)) {
      expect(word).toMatch(/pratic/i);
      expect(word).not.toMatch(/dossier/i);
    }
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
