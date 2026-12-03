import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WorkRegisterRecord, type RecordField } from './WorkRegisterRecord';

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
