import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const wipe = vi.hoisted(() => ({ wipeComputer: vi.fn() }));
vi.mock('../../../services/localWipe', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/localWipe')>()),
  wipeComputer: wipe.wipeComputer,
}));

const archive = vi.hoisted(() => ({ rules: vi.fn(), exportAll: vi.fn(), previewImport: vi.fn(), applyImport: vi.fn() }));
vi.mock('../../../services/archiveService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/archiveService')>()),
  archiveService: archive,
}));

import { WipeComputerSection } from './WipeComputerSection';

const draw = () => render(<WipeComputerSection />);
const open = () => fireEvent.click(screen.getByRole('button', { name: /Cancella i dati di questo computer…/ }));
const go = () => screen.getByRole('button', { name: 'Cancella i dati di questo computer' });

beforeEach(() => {
  wipe.wipeComputer.mockReset().mockResolvedValue(undefined);
  archive.rules.mockReset().mockResolvedValue({ phrase: 'abaco-lievito-mondo-sedia-treno', minCharacters: 16, minWords: 4 });
});

// T201 (the owner, 17/12): «Cancella i dati di questo computer», in the app's Impostazioni → Dati e privacy.
describe('«Cancella i dati di questo computer»', () => {
  it('offers «Esporta tutto» first, and says that without an archive nothing comes back', async () => {
    draw();
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Esporta tutto…' }));
    expect(await screen.findByText('abaco-lievito-mondo-sedia-treno')).toBeInTheDocument();
    expect(screen.getByText(/Prima esporta tutto/)).toBeInTheDocument();
    expect(screen.getByText(/l’archivio delle pratiche/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Esporta i miei dati/ })).toBeNull();
  });

  it('leaves the practices\' folders unless the box is ticked, and asks for CANCELLA', async () => {
    draw();
    open();
    const box = screen.getByRole('checkbox', { name: 'Cancella anche le cartelle delle pratiche' });
    expect(box).not.toBeChecked();
    expect(go()).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: /Scrivi CANCELLA/ }), { target: { value: 'cancella' } });
    expect(go()).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: /Scrivi CANCELLA/ }), { target: { value: 'CANCELLA' } });
    fireEvent.click(go());
    await waitFor(() => expect(wipe.wipeComputer).toHaveBeenCalledWith(false));
    expect(await screen.findByRole('status')).toHaveTextContent('Cancellazione in corso');
  });

  it('cannot be confirmed, closed or cancelled while «Esporta tutto» writes the archive', async () => {
    let finish: (value: unknown) => void = () => {};
    archive.exportAll.mockReset().mockReturnValue(new Promise((resolve) => (finish = resolve)));
    draw();
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Esporta tutto…' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Usa questa frase' }));
    fireEvent.click(screen.getByRole('button', { name: /Scegli dove salvare/ }));
    fireEvent.change(screen.getByRole('textbox', { name: /Scrivi CANCELLA/ }), { target: { value: 'CANCELLA' } });
    await waitFor(() => expect(go()).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Annulla' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Cancella i dati di questo computer…/ })).toBeDisabled();
    finish({ written: true, name: 'a.zip', practices: 0, documents: 0, attiFiles: 0, keychain: false });
    await waitFor(() => expect(go()).toBeEnabled());
  });

  it('sends the folders too when the box is ticked', async () => {
    draw();
    open();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Cancella anche le cartelle delle pratiche' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Scrivi CANCELLA/ }), { target: { value: 'CANCELLA' } });
    fireEvent.click(go());
    await waitFor(() => expect(wipe.wipeComputer).toHaveBeenCalledWith(true));
  });

  it('says it when the request fails, and the form stays', async () => {
    wipe.wipeComputer.mockRejectedValueOnce({ status: 500 });
    draw();
    open();
    fireEvent.change(screen.getByRole('textbox', { name: /Scrivi CANCELLA/ }), { target: { value: 'CANCELLA' } });
    fireEvent.click(go());
    expect(await screen.findByRole('alert')).toHaveTextContent('Non sono riuscito ad avviare la cancellazione');
    expect(go()).toBeEnabled();
  });
});
