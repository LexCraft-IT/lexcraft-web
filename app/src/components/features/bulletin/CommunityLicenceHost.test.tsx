import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CommunityLicenceHost } from './CommunityLicenceHost';
import { withCommunityLicence } from '../../../services/communityLicence';

const TEXT = { id: 't2', chiave: 'CONTRIBUTO_COMMUNITY' as const, versione: 2, titolo: 'Scrivere nella Community', corpo: 'Licenza CC BY 4.0.', conferma: 'Ho letto e accetto', azione: 'Pubblica' };

describe('CommunityLicenceHost', () => {
  it('shows the server’s text when a write asks for it, and sends the write again once accepted', async () => {
    const user = userEvent.setup();
    render(<CommunityLicenceHost />);
    const send = vi.fn().mockRejectedValueOnce({ status: 409, data: { richiedeTesto: TEXT } }).mockResolvedValueOnce('ok');
    const written = withCommunityLicence(send);
    expect(await screen.findByText('Scrivere nella Community')).toBeInTheDocument();
    expect(screen.getByText('Licenza CC BY 4.0.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pubblica' })).toBeDisabled();
    await user.click(screen.getByLabelText('Ho letto e accetto'));
    await user.click(screen.getByRole('button', { name: 'Pubblica' }));
    await expect(written).resolves.toBe('ok');
    expect(send).toHaveBeenLastCalledWith('t2');
    expect(screen.queryByText('Scrivere nella Community')).not.toBeInTheDocument();
  });

  it('answers no when the person cancels', async () => {
    const user = userEvent.setup();
    render(<CommunityLicenceHost />);
    const written = withCommunityLicence(() => Promise.reject({ status: 409, data: { richiedeTesto: TEXT } }));
    await user.click(await screen.findByRole('button', { name: 'Annulla' }));
    await expect(written).rejects.toMatchObject({ status: 409 });
  });
});
