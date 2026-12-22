import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { NotificationHost } from './NotificationHost';
import { notificationStore, notify } from './notifications';

afterEach(() => notificationStore.setState({ entries: [] }));

describe('a notification with a link', () => {
  it('draws the practice name as a link to its page, the rest as text', () => {
    render(<MemoryRouter><NotificationHost /></MemoryRouter>);
    act(() => {
      notify({ type: 'success', message: 'Aggiunto a «Rossi / Bianchi»', duration: 0, link: { text: '«Rossi / Bianchi»', to: '/pratiche?dossier=d-42' } });
    });
    const link = screen.getByRole('link', { name: '«Rossi / Bianchi»' });
    expect(link).toHaveAttribute('href', '/pratiche?dossier=d-42');
    expect(link.closest('p')?.textContent).toBe('Aggiunto a «Rossi / Bianchi»');
  });

  it('without a link, or with words that are not in the message, it stays plain text', () => {
    render(<MemoryRouter><NotificationHost /></MemoryRouter>);
    act(() => {
      notify({ type: 'info', message: 'Già presente', duration: 0 });
      notify({ type: 'info', message: 'Fatto', duration: 0, link: { text: 'altro', to: '/x' } });
    });
    expect(screen.queryByRole('link')).toBeNull();
  });
});
