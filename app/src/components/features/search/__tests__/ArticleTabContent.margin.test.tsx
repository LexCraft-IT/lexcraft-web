import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { ArticleData, NormaVisitata } from '../../../../types';

// The reader outside the act's sheet («lettura pulita»), on the layout the app always runs (variant B): where «A
// margine» is drawn and where it is not (R4, G-811, G-740).
const desktop = vi.hoisted(() => ({ value: true }));
vi.mock('../../../../hooks/useIsDesktop', () => ({ useIsDesktop: () => desktop.value, isDesktopViewport: () => desktop.value, useMediaQuery: () => desktop.value }));
vi.mock('../../../../spike/variante', async (importOriginal) => ({ ...(await importOriginal<object>()), useVariante: () => 'b' }));
vi.mock('../../../../services/articleDiscussionService', () => ({
  articleDiscussionService: {
    list: vi.fn().mockResolvedValue({ data: [], pagination: { page: 1, limit: 20, total: 0, pages: 1 } }),
    listPassages: vi.fn().mockResolvedValue([]),
    create: vi.fn(), comment: vi.fn(), report: vi.fn(), voteThread: vi.fn(), voteComment: vi.fn(), setPassageReleased: vi.fn(),
  },
}));
vi.mock('../../../../services/studiaService', () => ({ studiaService: { forArticle: () => Promise.resolve([]) } }));
vi.mock('../../../../services/authService', () => ({ isSessionKnown: () => true, isAuthenticated: () => true }));
vi.mock('../../../../services/notificationService', () => ({ notificationService: { checkNorma: vi.fn().mockResolvedValue({ changed: false }) } }));
vi.mock('../../../../features/merlt/useMerltFeatures', () => ({
  useMerltFeatures: () => ({ canContribute: false, qaAskable: false, consentLevel: 'none', merltEnabled: false }),
}));
vi.mock('../../../../plugins/PluginSlot', () => ({ PluginSlot: () => null }));
vi.mock('../../dossier/AddToDossierPopover', () => ({ AddToDossierPopover: () => null }));
vi.mock('../CaseLawSection', () => ({
  CaseLawSection: ({ open }: { open?: boolean }) => <div data-testid="caselaw" data-open={String(open)} />,
}));

import { ArticleTabContent } from '../ArticleTabContent';
import { appStore } from '../../../../store/useAppStore';
import { articleGlossesPath } from '../../../../utils/deepLinks';

const NORMA: NormaVisitata = {
  tipo_atto: 'codice civile', data: '1942-03-16', numero_atto: '262', numero_articolo: '2043', allegato: '2',
  urn: 'urn:nir:stato:regio.decreto:1942-03-16;262:2~art2043',
};
const data: ArticleData = {
  norma_data: NORMA,
  article_text: 'Art. 2043\n\n(Risarcimento per fatto illecito).\n\nQualunque fatto doloso o colposo obbliga a risarcire il danno.',
  url: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:regio.decreto:1942-03-16;262:2~art2043',
} as ArticleData;

const show = () => render(<MemoryRouter><ArticleTabContent data={data} tabId="t1" /></MemoryRouter>);
const margin = () => document.querySelector<HTMLElement>('aside[data-panel]');
const desktopRow = (container: HTMLElement) => container.querySelector<HTMLElement>('div.hidden.md\\:flex')!;
const phoneRow = (container: HTMLElement) => container.querySelector<HTMLElement>('div.flex.md\\:hidden')!;

beforeEach(() => {
  desktop.value = true;
  window.sessionStorage.clear();
  appStore.setState({
    highlights: [], annotations: [], bookmarks: [], dossiers: [],
    loadAnnotationsForArticle: vi.fn(), loadHighlightsForArticle: vi.fn(),
  });
});

describe('ArticleTabContent — where «A margine» is drawn (R4)', () => {
  it('outside the act\'s sheet, on a computer, the reader keeps its own page: the bar\'s lists, the sections under the text', () => {
    const { container } = show();
    expect(margin()).toBeNull();
    // The bar is the classic one: «Note» and «Evidenziazioni» open their spaces, «Glosse» its margin.
    const names = within(desktopRow(container)).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(names).toEqual(expect.arrayContaining(['Note', 'Evidenziazioni', 'Glosse', 'Al dossier']));
    expect(names).not.toContain('A margine');
    // The case law keeps its own opening, and the source its line under the text.
    expect(screen.getByTestId('caselaw')).toHaveAttribute('data-open', 'undefined');
    expect(screen.getByText('Visualizza fonte ufficiale')).toBeInTheDocument();
  });

  it('on a phone the voices come under the text, closed, in the place of the sections that stood there', () => {
    desktop.value = false;
    show();
    const aside = margin()!;
    expect(aside).toHaveAttribute('data-margin', 'below');
    const voices = within(aside).getAllByRole('button', { hidden: true }).filter((b) => b.closest('h3'));
    expect(voices.map((v) => v.textContent)).toEqual(['Giurisprudenza', 'Glosse0', 'Le tue note0', 'Schede di studio', 'Vigenza']);
    for (const voice of voices) expect(voice).toHaveAttribute('aria-expanded', 'false');
    // After the text's column, in the page.
    const column = document.querySelector('[data-reading-column]')!;
    expect(column.compareDocumentPosition(aside) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The source is the margin's «Vigenza»: said once.
    expect(screen.getAllByText('Visualizza fonte ufficiale')).toHaveLength(1);
    expect(aside).toContainElement(screen.getByText('Visualizza fonte ufficiale'));
  });

  it('on a phone «Note» of «⋯» opens the margin\'s voice, and «Evidenziazioni» its space under the bar', () => {
    desktop.value = false;
    const { container } = show();
    const more = () => {
      fireEvent.click(within(phoneRow(container)).getByRole('button', { name: 'Altre azioni sull’articolo' }));
      return within(phoneRow(container)).getByRole('menu');
    };
    fireEvent.click(within(more()).getByRole('menuitem', { name: 'Note' }));
    const notes = within(margin()!).getByRole('button', { name: 'Le tue note', hidden: true });
    expect(notes).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(within(more()).getByRole('menuitem', { name: 'Evidenziazioni' }));
    expect(screen.getByRole('region', { name: /Evidenziazioni/ })).toBeInTheDocument();
  });
});

describe('ArticleTabContent — an address that asks the glosses (T188)', () => {
  it('«?voce=glosse» on this article opens its glosses once, then leaves the address', async () => {
    desktop.value = false;
    window.history.replaceState(null, '', articleGlossesPath(NORMA));
    show();
    const voice = () => document.querySelector('[data-margin-voice="glosses"] h3 button');
    await vi.waitFor(() => expect(voice()).toHaveAttribute('aria-expanded', 'true'));
    expect(new URLSearchParams(window.location.search).get('voce')).toBeNull();
    expect(new URLSearchParams(window.location.search).get('norma')).not.toBeNull();
    window.history.replaceState(null, '', '/');
  });

  it('another article\'s request is not this one\'s', () => {
    desktop.value = false;
    window.history.replaceState(null, '', articleGlossesPath({ ...NORMA, numero_articolo: '2044', urn: 'urn:x~art2044' }));
    show();
    expect(document.querySelector('[data-margin-voice="glosses"] h3 button')).toHaveAttribute('aria-expanded', 'false');
    expect(new URLSearchParams(window.location.search).get('voce')).toBe('glosse');
    window.history.replaceState(null, '', '/');
  });
});

