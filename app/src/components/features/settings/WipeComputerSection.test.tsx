import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const wipe = vi.hoisted(() => ({ wipeComputer: vi.fn() }));
vi.mock('../../../services/localWipe', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/localWipe')>()),
  wipeComputer: wipe.wipeComputer,
}));

import { WipeComputerSection } from './WipeComputerSection';

const onExport = vi.fn();
const draw = () => render(<WipeComputerSection onExport={onExport} exportBusy={false} />);
const open = () => fireEvent.click(screen.getByRole('button', { name: /Cancella i dati di questo computer…/ }));
const go = () => screen.getByRole('button', { name: 'Cancella i dati di questo computer' });

beforeEach(() => {
  wipe.wipeComputer.mockReset().mockResolvedValue(undefined);
  onExport.mockReset();
});

// T201 (the owner, 17/12): «Cancella i dati di questo computer», in the app's Impostazioni → Dati e privacy.
describe('«Cancella i dati di questo computer»', () => {
  it('offers the export first, says what goes and what the exports do not hold', () => {
    draw();
    open();
    fireEvent.click(screen.getByRole('button', { name: /Esporta i miei dati/ }));
    expect(onExport).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/l’archivio delle pratiche/)).toBeInTheDocument();
    expect(screen.getByText(/non contiene le pratiche di Work/)).toBeInTheDocument();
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
