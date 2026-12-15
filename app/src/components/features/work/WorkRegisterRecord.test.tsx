import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WorkRegisterRecord, type RecordField } from './WorkRegisterRecord';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';

// The record reads the firm's members (a member field's choices): answered here, never out to the network.
let api: ReturnType<typeof fakeWorkApi>;
beforeEach(() => {
  api = fakeWorkApi({ 'GET /work/members': { data: { members: fx.members } } });
});
afterEach(() => api.restore());

const fields: RecordField[] = [
  { key: 'client', label: 'Cliente', kind: 'text' },
  { key: 'counterparty', label: 'Controparte', kind: 'text' },
];

function renderRecord(values: Record<string, unknown>, version: number, onSave = vi.fn(async () => false)) {
  const props = { model: 'WorkPractice', fields, onSave, busy: false, error: null, editLabel: 'Modifica i dati', idPrefix: 'p' };
  const view = render(<WorkRegisterRecord {...props} values={values} version={version} />);
  return { onSave, again: (next: Record<string, unknown>, v: number) => view.rerender(<WorkRegisterRecord {...props} values={next} version={v} />) };
}

describe('WorkRegisterRecord after the row changed under an open form', () => {
  it('keeps what was typed, shows the fresh row over it and sends only the typed field on the next save', async () => {
    const { onSave, again } = renderRecord({ client: 'Alfa', counterparty: 'Beta' }, 1);
    await userEvent.click(screen.getByRole('button', { name: 'Modifica i dati' }));
    await userEvent.type(screen.getByLabelText(/Controparte/), ' bis');
    again({ client: 'Alfa nuovo', counterparty: 'Beta' }, 2);
    const fresh = screen.getByRole('region', { name: 'Dati aggiornati' });
    expect(within(fresh).getByText('Alfa nuovo')).toBeInTheDocument();
    expect(screen.getByLabelText(/Controparte/)).toHaveValue('Beta bis');
    expect(onSave).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    // The client changed elsewhere and was not touched here: it is not sent back over the newer value.
    expect(onSave).toHaveBeenCalledWith({ counterparty: 'Beta bis' });
  });
});

describe('WorkRegisterRecord: euro fields', () => {
  const money: RecordField[] = [{ key: 'valueCents', label: 'Valore (€)', kind: 'cents' }];
  const open = async (values: Record<string, unknown>) => {
    const onSave = vi.fn(async () => false);
    render(<WorkRegisterRecord model="WorkPractice" fields={money} values={values} version={1} onSave={onSave} busy={false} error={null} editLabel="Modifica i dati" idPrefix="m" />);
    await userEvent.click(screen.getByRole('button', { name: 'Modifica i dati' }));
    return { onSave, input: screen.getByLabelText(/Valore/) as HTMLInputElement };
  };

  it('reads «1.250» as 1.250,00 euro, «1250,50» and «1.250,50» as written', async () => {
    for (const [typed, cents] of [['1.250', 125000], ['1250,50', 125050], ['1.250,50', 125050]] as const) {
      const { onSave, input } = await open({ valueCents: null });
      expect(input).toHaveAttribute('inputmode', 'decimal');
      await userEvent.type(input, typed);
      await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
      expect(onSave).toHaveBeenCalledWith({ valueCents: cents });
      document.body.innerHTML = '';
    }
  });

  it('refuses what is not an amount, with a message, and sends nothing', async () => {
    const { onSave, input } = await open({ valueCents: null });
    await userEvent.type(input, 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/Scrivi l’importo in euro/)).toBeInTheDocument();
  });

  it('rereads a saved value identically, keeps zero, and empty means no value', async () => {
    const saved = await open({ valueCents: 850000 });
    expect(saved.input).toHaveValue('8500,00');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(saved.onSave).not.toHaveBeenCalled(); // nothing changed
    document.body.innerHTML = '';
    const zero = await open({ valueCents: 850000 });
    await userEvent.clear(zero.input);
    await userEvent.type(zero.input, '0');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(zero.onSave).toHaveBeenCalledWith({ valueCents: 0 });
    document.body.innerHTML = '';
    const empty = await open({ valueCents: 850000 });
    await userEvent.clear(empty.input);
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(empty.onSave).toHaveBeenCalledWith({ valueCents: null });
  });
});

describe('WorkRegisterRecord marks personal data with a sign, its words once (W3)', () => {
  it('a sign beside each personal field (its words for a screen reader), «Dato personale» once under the record', async () => {
    const { workStore } = await import('./workStore');
    workStore.setState({
      gate: { state: 'present', status: fx.status },
      classes: [
        { model: 'WorkPractice', field: 'client', class: 'personal', mirror: 'confirm' },
        { model: 'WorkPractice', field: 'counterparty', class: 'personal', mirror: 'confirm' },
      ],
    });
    renderRecord({ client: 'Alfa', counterparty: 'Beta' }, 1);
    // The words are not beside each label on screen: they are read with it.
    for (const word of screen.getAllByText('dato personale')) expect(word).toHaveClass('sr-only');
    expect(screen.getAllByText('dato personale')).toHaveLength(2);
    expect(screen.getAllByText('Dato personale')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Modifica i dati' }));
    expect(screen.getAllByText('Dato personale')).toHaveLength(1);
    workStore.setState({ gate: { state: 'unknown' }, classes: null });
  });
});
