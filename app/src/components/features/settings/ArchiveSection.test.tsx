import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const service = vi.hoisted(() => ({ rules: vi.fn(), exportAll: vi.fn(), previewImport: vi.fn(), applyImport: vi.fn() }));
vi.mock('../../../services/archiveService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/archiveService')>()),
  archiveService: service,
}));

import { ArchiveError } from '../../../services/archiveService';
import { ArchiveSection, ExportAll, LOST_PASSWORD, WHO_OPENS } from './ArchiveSection';
import { exportedOn } from './archiveWords';

const PHRASE = 'abaco-lievito-mondo-sedia-treno';
const COUNTS = { practices: 2, proceedings: 1, events: 3, subjects: 4, documents: 5, attiFiles: 1, feeDocuments: 0, entries: 0, quotes: 0, tasks: 0, trashed: 1 };

beforeEach(() => {
  for (const fn of Object.values(service)) fn.mockReset();
  service.rules.mockResolvedValue({ phrase: PHRASE, minCharacters: 16, minWords: 4 });
});

// T207 (the owner: «B», «zip con password, procedi»): «Esporta tutto» and «Importa tutto», in the app's Dati e privacy.
describe('«Esporta tutto»', () => {
  const open = async () => {
    render(<ArchiveSection />);
    fireEvent.click(screen.getByRole('button', { name: 'Esporta tutto…' }));
    await screen.findByText(PHRASE);
  };
  const write = () => screen.getByRole('button', { name: /Scegli dove salvare/ });

  it('says plainly what a lost password means and who opens the archive', async () => {
    await open();
    expect(screen.getByText(LOST_PASSWORD)).toBeInTheDocument();
    expect(screen.getByText(WHO_OPENS)).toBeInTheDocument();
  });

  it('takes the proposed phrase, keeps nothing in the keychain unless asked, and asks the system’s dialog', async () => {
    await open();
    expect(write()).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Usa questa frase' }));
    expect(screen.getByLabelText('Password dell’archivio')).toHaveValue(PHRASE);
    expect(screen.getByRole('checkbox', { name: /portachiavi/ })).not.toBeChecked();
    service.exportAll.mockResolvedValue({ written: true, name: 'LexCraft-tutto-2026-12-18-1605.zip', practices: 2, documents: 5, attiFiles: 1, keychain: false });
    fireEvent.click(write());
    await waitFor(() => expect(service.exportAll).toHaveBeenCalledWith(PHRASE, false));
    expect(await screen.findByText(/Archivio scritto: LexCraft-tutto-2026-12-18-1605\.zip/)).toBeInTheDocument();
    // The password does not stay in the form.
    expect(screen.getByLabelText('Password dell’archivio')).toHaveValue('');
  });

  it('asks for the same password twice, sends the keychain’s box, and shows the server’s refusal', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('Password dell’archivio'), { target: { value: 'una frase di prova lunga' } });
    fireEvent.change(screen.getByLabelText('Ripeti la password dell’archivio'), { target: { value: 'una frase di prova lungA' } });
    expect(screen.getByText('Le due password non coincidono.')).toBeInTheDocument();
    expect(write()).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Ripeti la password dell’archivio'), { target: { value: 'una frase di prova lunga' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /portachiavi/ }));
    service.exportAll.mockRejectedValue(new ArchiveError('Esportazione annullata.', 'excel_cancelled'));
    fireEvent.click(write());
    await waitFor(() => expect(service.exportAll).toHaveBeenCalledWith('una frase di prova lunga', true));
    expect(await screen.findByRole('alert')).toHaveTextContent('Esportazione annullata.');
  });

  it('says so when the keychain was asked and the password did not reach it', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Usa questa frase' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /portachiavi/ }));
    service.exportAll.mockResolvedValue({ written: true, name: 'a.zip', practices: 0, documents: 0, attiFiles: 0, keychain: false });
    fireEvent.click(write());
    expect(await screen.findByRole('alert')).toHaveTextContent('non è stata salvata nel portachiavi');
  });
});

describe('two «Esporta tutto» on one page', () => {
  it('have forms of their own', () => {
    render(
      <>
        <ArchiveSection />
        <ExportAll />
      </>,
    );
    const ids = screen.getAllByRole('button', { name: 'Esporta tutto…' }).map((button) => button.getAttribute('aria-controls'));
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});

describe('«Importa tutto»', () => {
  const open = () => {
    render(<ArchiveSection />);
    fireEvent.click(screen.getByRole('button', { name: 'Importa tutto…' }));
  };

  it('says plainly what a lost password means and who opens the archive, here too', () => {
    open();
    expect(screen.getAllByText(LOST_PASSWORD).length).toBeGreaterThan(0);
    expect(screen.getAllByText(WHO_OPENS).length).toBeGreaterThan(0);
  });

  it('names the archive’s date and format, and leaves out a date that does not read', () => {
    expect(exportedOn({ exportedAt: '2026-12-18T15:05:00.000Z', appVersion: '1.85.0', formatVersion: 1 })).toMatch(/^Archivio esportato il 18 dicembre 2026.* con LexCraft 1\.85\.0, formato 1\.$/);
    expect(exportedOn({ exportedAt: 'non una data', appVersion: null, formatVersion: 1 })).toBe('Archivio esportato, formato 1.');
  });

  it('reads the archive, shows what it holds in counts, then imports', async () => {
    open();
    service.previewImport.mockResolvedValue({ previewId: 'p1', exportedAt: '2026-12-18T15:05:00.000Z', appVersion: '1.85.0', formatVersion: 1, counts: COUNTS, badFiles: 0, canApply: true });
    fireEvent.change(screen.getByLabelText('Password dell’archivio da importare'), { target: { value: 'una frase di prova lunga' } });
    fireEvent.click(screen.getByRole('button', { name: 'Scegli l’archivio…' }));
    await waitFor(() => expect(service.previewImport).toHaveBeenCalledWith({ password: 'una frase di prova lunga' }));
    expect(await screen.findByText('pratiche: 2')).toBeInTheDocument();
    expect(screen.getByText('voci nel cestino: 1')).toBeInTheDocument();
    expect(screen.queryByText(/preventivi/)).not.toBeInTheDocument();
    service.applyImport.mockResolvedValue({ imported: true, counts: COUNTS });
    fireEvent.click(screen.getByRole('button', { name: 'Importa' }));
    await waitFor(() => expect(service.applyImport).toHaveBeenCalledWith('p1'));
    expect(await screen.findByText(/Importazione completata/)).toBeInTheDocument();
  });

  it('uses the keychain’s password when asked, and refuses a damaged archive', async () => {
    open();
    service.previewImport.mockResolvedValue({ previewId: 'p2', exportedAt: '2026-12-18T15:05:00.000Z', appVersion: null, formatVersion: 1, counts: COUNTS, badFiles: 2, canApply: false });
    fireEvent.click(screen.getByRole('button', { name: /usa la password salvata/ }));
    await waitFor(() => expect(service.previewImport).toHaveBeenCalledWith({ useSaved: true }));
    expect(await screen.findByRole('alert')).toHaveTextContent('2 documenti non corrispondono');
    expect(screen.getByRole('button', { name: 'Importa' })).toBeDisabled();
  });

  it('says the server’s refusal: an app that is not empty', async () => {
    open();
    service.previewImport.mockRejectedValue(new ArchiveError('Si importa solo in un’app appena installata: questa ha già pratiche, soggetti, contabilità o impostazioni dello studio.', 'archive_not_empty'));
    fireEvent.change(screen.getByLabelText('Password dell’archivio da importare'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Scegli l’archivio…' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('appena installata');
  });
});
