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
    // Attached before the click, which rejects it: an unhandled rejection would fail the run.
    const outcome = expect(written).rejects.toMatchObject({ status: 409, data: { error: 'licence_declined' } });
    await user.click(await screen.findByRole('button', { name: 'Annulla' }));
    await outcome;
  });

  it('asks once for two writes of the same version, and sends both again once accepted', async () => {
    const user = userEvent.setup();
    render(<CommunityLicenceHost />);
    const first = vi.fn().mockRejectedValueOnce({ status: 409, data: { richiedeTesto: TEXT } }).mockResolvedValueOnce('uno');
    const second = vi.fn().mockRejectedValueOnce({ status: 409, data: { richiedeTesto: TEXT } }).mockResolvedValueOnce('due');
    const both = Promise.all([withCommunityLicence(first), withCommunityLicence(second)]);
    await user.click(await screen.findByLabelText('Ho letto e accetto'));
    expect(screen.getAllByText('Scrivere nella Community')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Pubblica' }));
    await expect(both).resolves.toEqual(['uno', 'due']);
  });

  it('answers no to an open question when it unmounts', async () => {
    const { unmount } = render(<CommunityLicenceHost />);
    const written = withCommunityLicence(() => Promise.reject({ status: 409, data: { richiedeTesto: TEXT } }));
    const outcome = expect(written).rejects.toMatchObject({ data: { error: 'licence_declined' } });
    await screen.findByText('Scrivere nella Community');
    unmount();
    await outcome;
  });
});
