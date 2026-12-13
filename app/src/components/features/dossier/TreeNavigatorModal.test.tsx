import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const resolveAct = vi.fn();
const legalFetch = vi.fn();
vi.mock('../../../utils/actUrn', () => ({ resolveAct: (...a: unknown[]) => resolveAct(...a) }));
vi.mock('../../../services/legalFetch', () => ({ legalFetch: (...a: unknown[]) => legalFetch(...a) }));

import { TreeNavigatorModal } from './TreeNavigatorModal';

beforeEach(() => {
  vi.clearAllMocks();
  resolveAct.mockResolvedValue({ urn: 'urn:l247', norma: { tipo_atto: 'legge', numero_atto: '247', data: '2012-12-31' } });
  legalFetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ articles: ['1', '3'] }) });
});

describe('TreeNavigatorModal', () => {
  it("opens on an act's index at once, and imports with the act's identity", async () => {
    const onImport = vi.fn();
    render(<TreeNavigatorModal open onClose={() => {}} onImport={onImport}
      initialAct={{ tipo_atto: 'legge', numero_atto: '247', data: '2012-12-31' }} />);
    await screen.findByText('Art. 3');
    expect(resolveAct).toHaveBeenCalledWith({ act_type: 'legge', act_number: '247', date: '2012-12-31' });
    fireEvent.click(screen.getByText('Art. 3'));
    fireEvent.click(screen.getByRole('button', { name: /Importa/ }));
    expect(onImport).toHaveBeenCalledWith(
      [{ numero: '3', urn: undefined }],
      { tipo_atto: 'legge', data: '2012-12-31', numero_atto: '247' },
    );
  });

  it('stores the day as the source has it, not as it was typed, so the act is one block', async () => {
    const onImport = vi.fn();
    render(<TreeNavigatorModal open onClose={() => {}} onImport={onImport} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'legge' } });
    fireEvent.change(screen.getByPlaceholderText('241'), { target: { value: '247' } });
    fireEvent.change(screen.getByPlaceholderText('aaaa o gg-mm-aaaa'), { target: { value: '31-12-2012' } });
    fireEvent.click(screen.getByRole('button', { name: /Cerca articoli/ }));
    await screen.findByText('Art. 1');
    fireEvent.click(screen.getByText('Art. 1'));
    fireEvent.click(screen.getByRole('button', { name: /Importa/ }));
    await waitFor(() => expect(onImport).toHaveBeenCalled());
    expect(onImport.mock.calls[0][1]).toEqual({ tipo_atto: 'legge', data: '2012-12-31', numero_atto: '247' });
  });

  it('shows an act type the list does not offer', async () => {
    render(<TreeNavigatorModal open onClose={() => {}} onImport={() => {}}
      initialAct={{ tipo_atto: 'legge regionale', numero_atto: '12', data: '2005-03-11' }} />);
    expect(screen.getByRole('combobox')).toHaveValue('legge regionale');
    await screen.findByText('Art. 1');
  });

  it("offers the Union's regulations and directives, and imports them under the source's type", async () => {
    resolveAct.mockResolvedValue({ urn: 'https://eur-lex.europa.eu/eli/dir/2019/1937/oj/ita', norma: { tipo_atto: 'direttiva ue', numero_atto: '1937', data: '2019' } });
    const onImport = vi.fn();
    render(<TreeNavigatorModal open onClose={() => {}} onImport={onImport} />);
    const select = screen.getByRole('combobox');
    expect(screen.getByRole('option', { name: 'Regolamento UE' })).toHaveValue('regolamento ue');
    fireEvent.change(select, { target: { value: 'direttiva ue' } });
    fireEvent.change(screen.getByLabelText('Numero'), { target: { value: '1937' } });
    fireEvent.change(screen.getByLabelText('Anno'), { target: { value: '2019' } });
    fireEvent.click(screen.getByRole('button', { name: /Cerca articoli/ }));
    await screen.findByText('Art. 1');
    expect(resolveAct).toHaveBeenCalledWith({ act_type: 'direttiva ue', act_number: '1937', date: '2019' });
    fireEvent.click(screen.getByText('Art. 1'));
    fireEvent.click(screen.getByRole('button', { name: /Importa/ }));
    await waitFor(() => expect(onImport).toHaveBeenCalled());
    expect(onImport.mock.calls[0][1]).toEqual({ tipo_atto: 'direttiva ue', data: '2019', numero_atto: '1937' });
  });

  it('keeps only the year of an act of the Union, even when a full day is typed', async () => {
    resolveAct.mockResolvedValue({ urn: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj/ita', norma: { tipo_atto: 'regolamento ue', numero_atto: '679', data: '2016-04-27' } });
    const onImport = vi.fn();
    render(<TreeNavigatorModal open onClose={() => {}} onImport={onImport} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'regolamento ue' } });
    fireEvent.change(screen.getByLabelText('Numero'), { target: { value: '679' } });
    fireEvent.change(screen.getByLabelText('Anno'), { target: { value: '27-04-2016' } });
    fireEvent.click(screen.getByRole('button', { name: /Cerca articoli/ }));
    await screen.findByText('Art. 1');
    fireEvent.click(screen.getByText('Art. 1'));
    fireEvent.click(screen.getByRole('button', { name: /Importa/ }));
    await waitFor(() => expect(onImport).toHaveBeenCalled());
    expect(onImport.mock.calls[0][1]).toEqual({ tipo_atto: 'regolamento ue', data: '2016', numero_atto: '679' });
  });
});

describe('TreeNavigatorModal — a second search', () => {
  it('a code is chosen and nothing more: no number, no date, and the search asks for the code alone', async () => {
    resolveAct.mockResolvedValue({ urn: 'urn:cc', norma: { tipo_atto: 'codice civile', numero_atto: '262', data: '1942-03-16' } });
    const onImport = vi.fn();
    render(<TreeNavigatorModal open onClose={() => {}} onImport={onImport} />);
    expect(screen.getByRole('combobox')).toHaveValue('codice civile');
    expect(screen.queryByLabelText('Numero')).toBeNull();
    expect(screen.queryByLabelText('Data')).toBeNull();
    expect(screen.queryByLabelText('Anno')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Cerca articoli/ }));
    await screen.findByText('Art. 1');
    expect(resolveAct).toHaveBeenCalledWith({ act_type: 'codice civile', act_number: undefined, date: undefined });
    fireEvent.click(screen.getByText('Art. 1'));
    fireEvent.click(screen.getByRole('button', { name: /Importa/ }));
    await waitFor(() => expect(onImport).toHaveBeenCalled());
    expect(onImport.mock.calls[0][1]).toEqual({ tipo_atto: 'codice civile', data: '1942-03-16', numero_atto: '262' });
  });

  it('the fields follow the type chosen: a law has number and date, a regulation of the Union number and year, a code none', () => {
    render(<TreeNavigatorModal open onClose={() => {}} onImport={vi.fn()} />);
    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'legge' } });
    expect(screen.getByLabelText('Numero')).toBeInTheDocument();
    expect(screen.getByLabelText('Data')).toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'regolamento ue' } });
    expect(screen.getByLabelText('Numero')).toBeInTheDocument();
    expect(screen.getByLabelText('Anno')).toBeInTheDocument();
    expect(screen.queryByLabelText('Data')).toBeNull();
    fireEvent.change(select, { target: { value: 'costituzione' } });
    expect(screen.queryByLabelText('Numero')).toBeNull();
    expect(screen.queryByLabelText('Anno')).toBeNull();
    expect(screen.queryByLabelText('Data')).toBeNull();
  });

  it("empties the first act's index, so a failed second search imports nothing under the wrong act", async () => {
    const onImport = vi.fn();
    render(<TreeNavigatorModal open onClose={() => {}} onImport={onImport}
      initialAct={{ tipo_atto: 'legge', numero_atto: '247', data: '2012-12-31' }} />);
    await screen.findByText('Art. 3');
    fireEvent.click(screen.getByText('Art. 3'));
    resolveAct.mockResolvedValueOnce({ urn: 'urn:l49', norma: { tipo_atto: 'legge', numero_atto: '49', data: '2023-04-21' } });
    legalFetch.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ error: 'non trovato' }) });
    fireEvent.change(screen.getByLabelText('Numero'), { target: { value: '49' } });
    fireEvent.click(screen.getByRole('button', { name: /Cerca articoli/ }));
    await screen.findByText('Testo non disponibile');
    expect(screen.queryByText('Art. 3')).toBeNull();
    expect(screen.getByRole('button', { name: /Importa/ })).toBeDisabled();
  });
});
