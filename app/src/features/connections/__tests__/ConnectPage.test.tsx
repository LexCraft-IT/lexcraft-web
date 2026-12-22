import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const getRequest = vi.fn();
const decide = vi.fn();
vi.mock('../connectionsService', () => ({
  connectionsService: {
    getRequest: (...args: unknown[]) => getRequest(...args),
    decide: (...args: unknown[]) => decide(...args),
  },
}));

import { ConnectPage } from '../ConnectPage';

const REQUEST = {
  id: 'req-1',
  client: { name: 'Claude Code', redirectHost: '127.0.0.1', registeredAutomatically: true },
  scopes: [
    { scope: 'dossier:read', label: 'Leggere i tuoi dossier di studio: i nomi e le norme e le sentenze che contengono' },
    { scope: 'dossier:write', label: 'Creare dossier e aggiungervi norme (non può modificare né cancellare nulla)' },
  ],
  deletion: { label: 'Eliminare dossier, voci e schede (finiscono nel cestino per 30 giorni; ogni eliminazione ti chiede conferma)' },
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
};

const assign = vi.fn();
const originalLocation = window.location;

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ConnectPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  getRequest.mockReset();
  decide.mockReset();
  assign.mockReset();
  Object.defineProperty(window, 'location', { configurable: true, value: { ...originalLocation, assign } });
});

afterEach(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
});

describe('ConnectPage', () => {
  it('shows the application, where it goes back to, that nobody verified it, and the scopes in Italian', async () => {
    getRequest.mockResolvedValue(REQUEST);
    renderAt('/connect?request=req-1');
    expect(await screen.findByText('Claude Code')).toBeInTheDocument();
    expect(getRequest).toHaveBeenCalledWith('req-1');
    expect(screen.getByText(/127\.0\.0\.1/)).toBeInTheDocument();
    expect(screen.getByText(/registrata automaticamente, non verificata/i)).toBeInTheDocument();
    expect(screen.getByText(REQUEST.scopes[0].label)).toBeInTheDocument();
    expect(screen.getByText(REQUEST.scopes[1].label)).toBeInTheDocument();
  });

  // A client known by the address of its metadata document (CIMD, MCP 2026-07-28): the page names the host that
  // publishes the document, the one thing about it that the application did not simply say of itself.
  describe('an application known by the address of its document', () => {
    const PUBLISHED = { ...REQUEST, client: { ...REQUEST.client, idHost: 'client.example', loopbackRedirect: false, redirectHost: 'claude.ai' } };

    it('names the host that publishes it, and says the name is that document’s word', async () => {
      getRequest.mockResolvedValue(PUBLISHED);
      renderAt('/connect?request=req-1');
      expect(await screen.findByText('Claude Code')).toBeInTheDocument();
      expect(screen.getByText(/si presenta con il documento pubblicato da/i)).toHaveTextContent('client.example');
      const warning = screen.getByText(/non verificata/i);
      expect(warning).toHaveTextContent(/il nome è quello dichiarato nel documento pubblicato da client\.example/i);
      expect(warning).not.toHaveTextContent(/registrata automaticamente/i);
      expect(warning).not.toHaveTextContent(/su questo computer/i);
      expect(warning).toHaveTextContent(/autorizza solo se hai appena avviato tu il collegamento/i);
    });

    it('adds that the access goes to a program on this computer when the request goes back there', async () => {
      getRequest.mockResolvedValue({ ...PUBLISHED, client: { ...PUBLISHED.client, loopbackRedirect: true, redirectHost: '127.0.0.1' } });
      renderAt('/connect?request=req-1');
      expect(await screen.findByText(/non verificata/i)).toHaveTextContent(/l’accesso passa a un programma su questo computer, che LexCraft non può riconoscere/i);
    });

    it('a registered application reads as before, with no host', async () => {
      getRequest.mockResolvedValue({ ...REQUEST, client: { ...REQUEST.client, idHost: null, loopbackRedirect: true } });
      renderAt('/connect?request=req-1');
      expect(await screen.findByText(/registrata automaticamente, non verificata/i)).toBeInTheDocument();
      expect(screen.queryByText(/si presenta con il documento/i)).toBeNull();
      expect(screen.queryByText(/su questo computer, che LexCraft/i)).toBeNull();
    });
  });

  it('warns, before the decision, that the app reads the dossiers and should not get personal data of clients', async () => {
    getRequest.mockResolvedValue(REQUEST);
    renderAt('/connect?request=req-1');
    const notice = await screen.findByRole('note', { name: 'Dati personali' });
    expect(notice).toHaveTextContent(/l’app leggerà i nomi dei tuoi dossier di studio, i titoli e i riferimenti delle voci, il testo delle norme e delle sentenze, le tue note, le tue schede e i tuoi percorsi di studio/i);
    // The practices are the desktop app's alone: no connected application reads them on the web.
    expect(notice).toHaveTextContent(/le pratiche restano fuori: stanno solo nell’app LexCraft sul computer/i);
    expect(notice).toHaveTextContent(/nei testi che l’app legge non scrivere dati personali dei clienti, oppure autorizza solo app AI di cui ti fidi/i);
  });

  describe('the app on a computer (G-659): one screen of its own', () => {
    const DESKTOP = {
      ...REQUEST,
      client: { name: 'LexCraft — MacBook (macOS 27.2)', redirectHost: '127.0.0.1', registeredAutomatically: true, kind: 'desktop' as const },
      scopes: [{ scope: 'sources:read', label: 'Cercare e leggere le fonti pubbliche (norme e sentenze) con il tuo account' }],
      deletion: null,
    };

    it('says «Collega questo computer a LexCraft», names the computer, lists the permissions as the server words them and the privacy sentence', async () => {
      getRequest.mockResolvedValue(DESKTOP);
      renderAt('/connect?request=req-1');
      expect(await screen.findByRole('heading', { name: 'Collega questo computer a LexCraft' })).toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: 'Nome di questo computer' })).toHaveValue('LexCraft — MacBook (macOS 27.2)');
      expect(screen.getByText(/Cercare e leggere le fonti pubbliche/)).toBeInTheDocument();
      expect(screen.getByText('Le parole che cerchi escono dal computer verso LexCraft, come sul web; i dati delle pratiche non escono mai.')).toBeInTheDocument();
      expect(screen.getByText(/Vai avanti solo se hai appena premuto «Collega» nell’app\./)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Collega' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Annulla' })).toBeInTheDocument();
      // None of the AI application's page: no deletion box, no «Autorizza»/«Rifiuta», no «non verificata», no personal-data warning.
      expect(screen.queryByRole('checkbox')).toBeNull();
      expect(screen.queryByRole('button', { name: /autorizza|rifiuta/i })).toBeNull();
      expect(screen.queryByText(/non verificata/i)).toBeNull();
      expect(screen.queryByText(/dati personali dei clienti/i)).toBeNull();
    });

    // The owner approved these words one by one (G-851); they come from the server, whole.
    const COMMUNITY = { version: 1, label: 'Voglio pubblicare [PROVA]', intro: 'Mentre leggi…', points: [{ strong: 'Niente parte da solo.', text: ' Si pubblica solo quando premi tu il pulsante.' }], closing: 'Puoi togliere il permesso…' };

    it('offers publishing in the community unticked, with every word in sight, and sends the version only when ticked', async () => {
      getRequest.mockResolvedValue({ ...DESKTOP, community: COMMUNITY });
      decide.mockResolvedValue({ redirectTo: 'http://127.0.0.1:5/callback' });
      renderAt('/connect?request=req-1');
      const box = await screen.findByRole('checkbox', { name: COMMUNITY.label });
      expect(box).not.toBeChecked();
      for (const words of [COMMUNITY.intro, COMMUNITY.points[0].strong, COMMUNITY.closing]) expect(screen.getByText(words)).toBeInTheDocument();
      fireEvent.click(box);
      fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
      await waitFor(() => expect(decide).toHaveBeenCalledWith('req-1', true, false, undefined, 1));
    });

    it('unticked, connects without it', async () => {
      getRequest.mockResolvedValue({ ...DESKTOP, community: COMMUNITY });
      decide.mockResolvedValue({ redirectTo: 'http://127.0.0.1:5/callback' });
      renderAt('/connect?request=req-1');
      fireEvent.click(await screen.findByRole('button', { name: 'Collega' }));
      await waitFor(() => expect(decide).toHaveBeenCalledWith('req-1', true, false));
    });

    it('«Collega» approves, without the deletion, and sends the browser back to the app', async () => {
      getRequest.mockResolvedValue({ ...DESKTOP, deletion: { label: 'Eliminare', granted: true } });
      decide.mockResolvedValue({ redirectTo: 'http://127.0.0.1:33418/callback?code=abc&state=s' });
      renderAt('/connect?request=req-1');
      fireEvent.click(await screen.findByRole('button', { name: 'Collega' }));
      await waitFor(() => expect(assign).toHaveBeenCalledWith('http://127.0.0.1:33418/callback?code=abc&state=s'));
      expect(decide).toHaveBeenCalledWith('req-1', true, false);
    });

    it('sends the name the lawyer gave the computer, trimmed (G-679, D5)', async () => {
      getRequest.mockResolvedValue(DESKTOP);
      decide.mockResolvedValue({ redirectTo: 'http://127.0.0.1:33418/callback?code=abc&state=s' });
      renderAt('/connect?request=req-1');
      const field = await screen.findByRole('textbox', { name: 'Nome di questo computer' });
      fireEvent.change(field, { target: { value: '  Portatile studio  ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
      await waitFor(() => expect(decide).toHaveBeenCalledWith('req-1', true, false, 'Portatile studio'));
    });

    it('an untouched or blank name is not sent', async () => {
      getRequest.mockResolvedValue(DESKTOP);
      decide.mockResolvedValue({ redirectTo: 'http://127.0.0.1:33418/callback?code=abc&state=s' });
      renderAt('/connect?request=req-1');
      fireEvent.change(await screen.findByRole('textbox', { name: 'Nome di questo computer' }), { target: { value: '   ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
      await waitFor(() => expect(decide).toHaveBeenCalledWith('req-1', true, false));
    });

    it('«Annulla» refuses and still sends the browser back, with the refusal', async () => {
      getRequest.mockResolvedValue(DESKTOP);
      decide.mockResolvedValue({ redirectTo: 'http://127.0.0.1:33418/callback?error=access_denied' });
      renderAt('/connect?request=req-1');
      fireEvent.click(await screen.findByRole('button', { name: 'Annulla' }));
      await waitFor(() => expect(assign).toHaveBeenCalledWith('http://127.0.0.1:33418/callback?error=access_denied'));
      expect(decide).toHaveBeenCalledWith('req-1', false, false);
    });

    it('draws a name built as markup as plain text', async () => {
      getRequest.mockResolvedValue({ ...DESKTOP, client: { ...DESKTOP.client, name: '<img src=x onerror=alert(1)>Mac' } });
      const { container } = renderAt('/connect?request=req-1');
      // The name is the field's value: text, never markup.
      expect(await screen.findByRole('textbox', { name: 'Nome di questo computer' })).toHaveValue('<img src=x onerror=alert(1)>Mac');
      expect(container.querySelector('img')).toBeNull();
    });
  });

  it('keeps the AI application\'s page as it was: its heading and «Autorizza» / «Rifiuta»', async () => {
    getRequest.mockResolvedValue(REQUEST);
    renderAt('/connect?request=req-1');
    expect(await screen.findByRole('heading', { name: 'Collegare un’applicazione a LexCraft' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Autorizza' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rifiuta' })).toBeInTheDocument();
    expect(screen.getByText('L’applicazione')).toBeInTheDocument();
  });

  it('renders a name built as markup as plain text', async () => {
    getRequest.mockResolvedValue({ ...REQUEST, client: { ...REQUEST.client, name: '<img src=x onerror=alert(1)>VisuaLex' } });
    const { container } = renderAt('/connect?request=req-1');
    expect(await screen.findByText('<img src=x onerror=alert(1)>VisuaLex')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });

  it('names an application without a name as such', async () => {
    getRequest.mockResolvedValue({ ...REQUEST, client: { ...REQUEST.client, name: null } });
    renderAt('/connect?request=req-1');
    expect(await screen.findByText(/applicazione senza nome/i)).toBeInTheDocument();
  });

  it('approves and sends the browser back to the application', async () => {
    getRequest.mockResolvedValue(REQUEST);
    decide.mockResolvedValue({ redirectTo: 'http://127.0.0.1:33418/callback?code=abc&state=s&iss=http%3A%2F%2Flocalhost%3A3001' });
    renderAt('/connect?request=req-1');
    fireEvent.click(await screen.findByRole('button', { name: /autorizza/i }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('http://127.0.0.1:33418/callback?code=abc&state=s&iss=http%3A%2F%2Flocalhost%3A3001'));
    expect(decide).toHaveBeenCalledWith('req-1', true, false);
  });

  it('starts the deletion box ticked when the connection already may delete, so reconnecting keeps it (final review)', async () => {
    getRequest.mockResolvedValue({ ...REQUEST, deletion: { ...REQUEST.deletion, granted: true } });
    decide.mockResolvedValue({ redirectTo: 'http://127.0.0.1:33418/callback?code=abc' });
    renderAt('/connect?request=req-1');
    expect(await screen.findByRole('checkbox', { name: REQUEST.deletion.label })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: /autorizza/i }));
    await waitFor(() => expect(decide).toHaveBeenCalledWith('req-1', true, true));
  });

  it('offers the deletion apart, unticked, and sends it only when ticked', async () => {
    getRequest.mockResolvedValue(REQUEST);
    decide.mockResolvedValue({ redirectTo: 'http://127.0.0.1:33418/callback?code=abc' });
    renderAt('/connect?request=req-1');
    const box = await screen.findByRole('checkbox', { name: REQUEST.deletion.label });
    expect(box).not.toBeChecked();
    // LC116: the browser draws the box dark in the dark theme, as the fields (`controlStyles`), not a white square.
    expect(box).toHaveClass('dark:[color-scheme:dark]');
    fireEvent.click(box);
    expect(box).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: /autorizza/i }));
    await waitFor(() => expect(decide).toHaveBeenCalledWith('req-1', true, true));
  });

  it('refuses and still sends the browser back, with the refusal', async () => {
    getRequest.mockResolvedValue(REQUEST);
    decide.mockResolvedValue({ redirectTo: 'http://127.0.0.1:33418/callback?error=access_denied' });
    renderAt('/connect?request=req-1');
    fireEvent.click(await screen.findByRole('button', { name: /rifiuta/i }));
    await waitFor(() => expect(assign).toHaveBeenCalled());
    expect(decide).toHaveBeenCalledWith('req-1', false, false);
  });

  it('never follows a redirect that is not http(s)', async () => {
    getRequest.mockResolvedValue(REQUEST);
    decide.mockResolvedValue({ redirectTo: 'javascript:alert(1)' });
    renderAt('/connect?request=req-1');
    fireEvent.click(await screen.findByRole('button', { name: /autorizza/i }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(assign).not.toHaveBeenCalled();
  });

  it('says what went wrong when the request is expired or unknown', async () => {
    getRequest.mockRejectedValue({ status: 410, message: 'La richiesta di collegamento è scaduta: riavvia il collegamento dall’applicazione.' });
    renderAt('/connect?request=req-1');
    expect(await screen.findByRole('alert')).toHaveTextContent(/scaduta/);
    expect(screen.queryByRole('button', { name: /autorizza/i })).toBeNull();
  });

  it('says so when the link carries no request', async () => {
    renderAt('/connect');
    expect(await screen.findByRole('alert')).toHaveTextContent(/collegamento non valido/i);
    expect(getRequest).not.toHaveBeenCalled();
  });
});
