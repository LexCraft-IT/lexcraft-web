import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { OwnForumProfile, PublicForumProfile } from '../../../types/forumProfile';

const service = vi.hoisted(() => ({ own: vi.fn(), save: vi.fn(), read: vi.fn(), validated: vi.fn(), report: vi.fn() }));
vi.mock('../../../services/forumProfileService', () => ({ forumProfileService: service }));
vi.mock('../../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => false }));

import { ForumProfilePage } from './ForumProfilePage';
import { ForumPublicProfilePage } from './ForumPublicProfilePage';

const own = (over: Partial<OwnForumProfile> = {}): OwnForumProfile => ({
  profile: null, required: true, canWrite: false, canSign: false, score: 0, contributions: { glosse: 0, risposte: 0 }, roles: [], nameWithdrawn: null, ...over,
});
const saved = (over: Partial<NonNullable<OwnForumProfile['profile']>> = {}) => ({
  id: 'p1', identity: 'pseudonym' as const, realName: null, pseudonym: 'civilista42', qualification: 'praticante' as const, materie: [], updatedAt: '2026-12-01T10:00:00.000Z', ...over,
});
const draw = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/forum/profilo" element={<ForumProfilePage />} />
      <Route path="/forum/profili/:profileId" element={<ForumPublicProfilePage />} />
      <Route path="/forum/community" element={<p>La Community</p>} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  vi.clearAllMocks();
  service.own.mockResolvedValue(own());
});

describe('the Forum\'s profile pages', () => {
  it.each(['/forum/profilo', '/forum/profili/p1'])('%s goes back to the Community while the switch is off', async (path) => {
    service.own.mockResolvedValue(own({ required: false }));
    draw(path);
    expect(await screen.findByText('La Community')).toBeInTheDocument();
    expect(service.read).not.toHaveBeenCalled();
  });

  it('saves a first profile under a pseudonym, asking for what is missing', async () => {
    draw('/forum/profilo');
    fireEvent.click(await screen.findByRole('radio', { name: 'Pseudonimo' }));
    fireEvent.change(screen.getByLabelText('Pseudonimo', { selector: 'input' }), { target: { value: ' civilista42 ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Scegli la qualifica.');
    fireEvent.change(screen.getByLabelText('Qualifica'), { target: { value: 'praticante' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Diritto civile' }));
    service.save.mockRejectedValueOnce({ status: 409, message: 'Questo pseudonimo è già usato' });
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(await screen.findByText('Questo pseudonimo è già usato')).toBeInTheDocument();
    service.save.mockResolvedValueOnce(own({ canWrite: true, profile: saved({ materie: ['DIRITTO_CIVILE'] }) }));
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(await screen.findByText('Profilo salvato.')).toBeInTheDocument();
    expect(service.save).toHaveBeenLastCalledWith({ identity: 'pseudonym', pseudonym: 'civilista42', qualification: 'praticante', materie: ['DIRITTO_CIVILE'] });
    expect(screen.getByRole('link', { name: 'Vedi la pagina pubblica' })).toHaveAttribute('href', '/forum/profili/p1');
  });

  it('says before saving that the real name will show on what is already published', async () => {
    service.own.mockResolvedValue(own({ profile: saved(), contributions: { glosse: 0, risposte: 3 } }));
    draw('/forum/profilo');
    expect(await screen.findByRole('button', { name: 'Salva' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Nome vero' }));
    expect(screen.getByText(/I 3 contributi che hai già pubblicato nel Forum mostreranno il nome vero/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salva e mostra il nome vero' })).toBeInTheDocument();
  });

  it('does not let a pseudonym cover what stands under another name', async () => {
    service.own.mockResolvedValue(own({ contributions: { glosse: 1, risposte: 0 } }));
    draw('/forum/profilo');
    fireEvent.click(await screen.findByRole('radio', { name: 'Pseudonimo' }));
    expect(screen.getByText(/Il contributo che hai già pubblicato nel Forum porta un altro nome/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salva' })).toBeDisabled();
  });

  it('says why a name was withdrawn, with nothing to change', async () => {
    service.own.mockResolvedValue(own({ profile: saved(), nameWithdrawn: { at: '2026-12-01T10:00:00.000Z', reason: 'Non è un avvocato' } }));
    draw('/forum/profilo');
    expect(await screen.findByText('Motivo: Non è un avvocato')).toBeInTheDocument();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  const person: PublicForumProfile = { id: 'p2', name: 'Maria Bianchi', identity: 'real_name', qualification: 'avvocato', materie: ['DIRITTO_CIVILE'], score: 41, roles: [{ materia: 'DIRITTO_CIVILE', role: 'validator' }], validatedCount: 0 };

  it('shows a person\'s public page and sends the report on their name', async () => {
    service.read.mockResolvedValue(person);
    service.report.mockResolvedValue(undefined);
    draw('/forum/profili/p2');
    expect(await screen.findByRole('article', { name: 'Maria Bianchi' })).toHaveTextContent('Avvocato o avvocata · nome e qualifica dichiarati da chi scrive');
    expect(screen.getByText('Valida diritto civile')).toBeInTheDocument();
    expect(service.validated).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Non è chi dice di essere' }));
    const space = screen.getByRole('region', { name: 'Segnalare questo profilo?' });
    fireEvent.change(within(space).getByRole('textbox'), { target: { value: 'Conosco la persona vera' } });
    fireEvent.click(within(space).getByRole('button', { name: 'Segnala' }));
    expect(await screen.findByText('Segnalazione inviata ai responsabili del Forum.')).toBeInTheDocument();
    expect(service.report).toHaveBeenCalledWith('p2', 'Conosco la persona vera');
  });

  it('offers no report on one\'s own page nor on a withdrawn name', async () => {
    service.own.mockResolvedValue(own({ profile: saved({ id: 'p2' }) }));
    service.read.mockResolvedValue(person);
    const first = draw('/forum/profili/p2');
    expect(await screen.findByRole('link', { name: 'Modifica il tuo profilo' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Non è chi dice di essere' })).not.toBeInTheDocument();
    first.unmount();
    service.own.mockResolvedValue(own());
    service.read.mockResolvedValue({ ...person, identity: 'withdrawn', name: 'nome ritirato', qualification: null });
    draw('/forum/profili/p2');
    expect(await screen.findByRole('heading', { name: 'Nome ritirato' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Non è chi dice di essere' })).not.toBeInTheDocument());
  });
});
