import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { appStore } from '../../../store/useAppStore';
import { sectionStore } from '../../../features/sections/useSection';
import type { InternalAxiosRequestConfig } from 'axios';
import { apiClient } from '../../../services/api';
import type { WorkExcelPreview } from '../../../types/work';
import { resetWork, workStore } from '../work/workStore';
import { fakeWorkApi } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';
import { impegniRange } from '../work/__fixtures__/impegni';
import { DossierListView } from './DossierListView';

// «Importa» on the practices (T199, PR F): where Work is, a dossier's JSON or a workbook, and it says so.
const here = vi.hoisted(() => ({ inApp: true }));
vi.mock('../../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => here.inApp, useDesktopAppAnswer: () => here.inApp, desktopAppAnswer: () => Promise.resolve(here.inApp), _resetInDesktopAppForTests: () => {} }));
const viewport = vi.hoisted(() => ({ desktop: true }));
vi.mock('../../../hooks/useIsDesktop', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../hooks/useIsDesktop')>()),
  useIsDesktop: () => viewport.desktop,
}));

let api: ReturnType<typeof fakeWorkApi> | null = null;
const refreshDossiers = vi.fn(async () => undefined);

beforeEach(() => {
  here.inApp = true;
  viewport.desktop = true;
  refreshDossiers.mockClear();
  resetWork();
  workStore.setState({ gate: { state: 'absent' } });
  sectionStore.setState({ section: 'opus', dossierKind: 'lavoro' });
  appStore.setState({ dossiers: [], practices: [], activePracticeId: null, searchTrigger: null, searchQueue: [], isLoadingData: false, refreshDossiers } as never);
});
afterEach(() => api?.restore());

const counts = { create: 0, update: 0, unchanged: 0, conflict: 0, invalid: 0 };
const PREVIEW: WorkExcelPreview = {
  previewId: 'p-1',
  expiresAt: '2027-03-10T10:15:00.000Z',
  file: { sha256: 'a'.repeat(64), bytes: 1000 },
  format: { id: 'firm', name: 'Scadenzario dello studio (v3)' },
  choices: { people: [{ key: 'persona uno', name: 'Persona Uno', rows: 2, sheets: ['Pratiche'], reason: null, suggested: null }], subjects: [] },
  canApply: true,
  blocking: [],
  ignoredSheets: [],
  totals: { ...counts, create: 2 },
  indirectDates: { count: 0, text: null, truncated: false, rows: [] },
  nextChecks: { count: 0, text: null, truncated: false, rows: [] },
  sheets: [],
};

function work(routes: Parameters<typeof fakeWorkApi>[0] = {}) {
  workStore.setState({ gate: { state: 'present', status: fx.status } });
  api = fakeWorkApi({
    'GET /work/practices': { data: { practices: [fx.practiceActive] } },
    'GET /work/events': { data: { events: fx.eventList } },
    'GET /work/proceedings': { data: { proceedings: fx.proceedingList } },
    'GET /work/rules': { data: { rules: fx.rules } },
    'GET /work/impegni': { data: { ...impegniRange, tasks: [] } },
    'GET /work/members': { data: { members: fx.members } },
    ...routes,
  });
}
const renderList = () => render(<MemoryRouter><DossierListView onSelect={() => {}} showToast={() => {}} /></MemoryRouter>);
const IMPORT = 'Importa (JSON di una pratica o foglio Excel)';

describe('«Importa» on the practices', () => {
  it('says what it takes where Work is, and offers the practice\'s JSON and the workbook', async () => {
    work();
    renderList();
    const button = await screen.findByRole('button', { name: IMPORT });
    expect(button).toHaveAttribute('title', IMPORT);
    expect(button).toHaveTextContent('Importa');
    await userEvent.click(button);
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Importa da file JSON'),
      expect.stringContaining('Importa da foglio Excel'),
    ]);
  });

  it('is the practice\'s JSON alone, as before, where Work is not', async () => {
    renderList();
    expect(screen.getByRole('button', { name: 'Importa una pratica da file JSON' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: IMPORT })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Importa un foglio Excel' })).toBeNull();
  });

  it('holds both ways in «⋯» on a phone', async () => {
    viewport.desktop = false;
    work();
    renderList();
    await userEvent.click(await screen.findByRole('button', { name: 'Altre azioni sulle pratiche' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Importa da file JSON'),
      expect.stringContaining('Importa da foglio Excel'),
    ]);
  });

  it('chooses the workbook in the shell\'s dialog, shows the preview in the page, imports with the choices and reads the practices again', async () => {
    work({
      'POST /work/excel/import/preview': { data: PREVIEW },
      'POST /work/excel/import/p-1/apply': { data: { applied: true, created: 2, updated: 0, unchanged: 0, skipped: { conflict: 0, invalid: 0 }, nextChecks: { count: 0, text: null, truncated: false, rows: [] } } },
    });
    renderList();
    await userEvent.click(await screen.findByRole('button', { name: IMPORT }));
    await userEvent.click(screen.getByRole('menuitem', { name: /Importa da foglio Excel/ }));

    // The page names no file: the request is empty, and a slow choice in the dialog is not cut.
    const region = await screen.findByRole('region', { name: 'Importa un foglio Excel' });
    expect(await within(region).findByText('Scadenzario dello studio (v3)')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    const preview = api!.sent.find((c) => c.url === '/work/excel/import/preview');
    expect([JSON.parse(preview!.data as string), preview!.timeout]).toEqual([{}, 0]);

    const apply = within(region).getByRole('button', { name: 'Importa' });
    expect(apply).toBeDisabled();
    await userEvent.selectOptions(within(region).getByRole('combobox', { name: 'Persona Uno' }), 'create');
    await userEvent.click(apply);

    expect(await within(region).findByText(/Importazione riuscita: 2 righe create/)).toBeInTheDocument();
    expect(JSON.parse(api!.sent.find((c) => c.url === '/work/excel/import/p-1/apply')!.data as string)).toEqual({ people: [{ name: 'Persona Uno', action: 'create' }] });
    expect(refreshDossiers).toHaveBeenCalledTimes(1);
    await userEvent.click(within(region).getByRole('button', { name: 'Chiudi' }));
    expect(screen.queryByRole('region', { name: 'Importa un foglio Excel' })).toBeNull();
  });

  it('starts from the server\'s suggestion, and says the import is running while the apply is held, with no way to close it', async () => {
    const suggested = { ...PREVIEW, choices: { people: [{ ...PREVIEW.choices.people[0], suggested: 'leave' as const }], subjects: [] } };
    work({
      'POST /work/excel/import/preview': { data: suggested },
      'POST /work/excel/import/p-1/apply': { data: { applied: true, created: 2, updated: 0, unchanged: 0, skipped: { conflict: 0, invalid: 0 }, nextChecks: { count: 0, text: null, truncated: false, rows: [] } } },
    });
    renderList();
    await userEvent.click(await screen.findByRole('button', { name: IMPORT }));
    await userEvent.click(screen.getByRole('menuitem', { name: /Importa da foglio Excel/ }));
    const region = await screen.findByRole('region', { name: 'Importa un foglio Excel' });
    expect(await within(region).findByRole('combobox', { name: 'Persona Uno' })).toHaveValue('leave');
    const apply = within(region).getByRole('button', { name: 'Importa' });
    expect(apply).toBeEnabled();

    const inner = apiClient.defaults.adapter as (config: InternalAxiosRequestConfig) => Promise<unknown>;
    let release = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    apiClient.defaults.adapter = async (config) => {
      if (config.url?.endsWith('/apply')) await gate;
      return inner(config) as never;
    };
    await userEvent.click(apply);
    expect(await within(region).findByText('Importazione in corso: può richiedere qualche minuto. Non chiudere LexCraft.')).toBeInTheDocument();
    expect(within(region).getByRole('button', { name: 'Annulla' })).toBeDisabled();
    expect(within(region).getByRole('button', { name: 'Importa' })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('region', { name: 'Importa un foglio Excel' })).toBeInTheDocument();
    release();
    expect(await within(region).findByText(/Importazione riuscita: 2 righe create/)).toBeInTheDocument();
    expect(within(region).queryByText(/Importazione in corso/)).toBeNull();
  });

  it('says a dialog closed without a choice as the server said it, and closes with «Chiudi»', async () => {
    work({ 'POST /work/excel/import/preview': { status: 409, data: { error: 'excel_cancelled', detail: 'Importazione annullata.' } } });
    renderList();
    await userEvent.click(await screen.findByRole('button', { name: IMPORT }));
    await userEvent.click(screen.getByRole('menuitem', { name: /Importa da foglio Excel/ }));
    const region = await screen.findByRole('region', { name: 'Importa un foglio Excel' });
    expect(await within(region).findByRole('alert')).toHaveTextContent('Importazione annullata.');
    await userEvent.click(within(region).getByRole('button', { name: 'Chiudi' }));
    expect(screen.queryByRole('region', { name: 'Importa un foglio Excel' })).toBeNull();
    expect(refreshDossiers).not.toHaveBeenCalled();
  });

  it('says a preview that expired in the server\'s words, and writes nothing', async () => {
    work({
      'POST /work/excel/import/preview': { data: { ...PREVIEW, choices: { people: [], subjects: [] } } },
      'POST /work/excel/import/p-1/apply': { status: 404, data: { detail: 'Anteprima non trovata o scaduta: rifarla.' } },
    });
    renderList();
    await userEvent.click(await screen.findByRole('button', { name: IMPORT }));
    await userEvent.click(screen.getByRole('menuitem', { name: /Importa da foglio Excel/ }));
    const region = await screen.findByRole('region', { name: 'Importa un foglio Excel' });
    await userEvent.click(await within(region).findByRole('button', { name: 'Importa' }));
    expect(await within(region).findByRole('alert')).toHaveTextContent('Anteprima non trovata o scaduta: rifarla.');
    expect(within(region).queryByRole('heading', { name: /Anteprima/ })).toBeNull();
    expect(refreshDossiers).not.toHaveBeenCalled();
  });

  it('names both ways in the empty list, where Work is', async () => {
    work({ 'GET /work/practices': { data: { practices: [] } }, 'GET /work/events': { data: { events: [] } }, 'GET /work/proceedings': { data: { proceedings: [] } } });
    renderList();
    const empty = (await screen.findByRole('heading', { name: 'Nessuna pratica, per ora' })).closest<HTMLElement>('[data-variant="dossier"]')!;
    expect(within(empty).getByRole('button', { name: 'Importa da file JSON' })).toBeInTheDocument();
    expect(within(empty).getByRole('button', { name: 'Importa da foglio Excel' })).toBeInTheDocument();
    expect(within(empty).queryByRole('button', { name: 'Importa da un file' })).toBeNull();
  });
});
