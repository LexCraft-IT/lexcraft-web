import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { FetchDecisionAnswer } from '../../../types/decisions';

// The popover is the dossier's, tested there: here, what the view hands it.
vi.mock('../dossier/AddToDossierPopover', () => ({
  AddToDossierPopover: ({ isOpen, sentenza, onAdded, onDuplicate }: {
    isOpen: boolean; sentenza?: { etichetta: string };
    onAdded: (id: string, title: string) => void; onDuplicate: (title: string) => void;
  }) => (isOpen ? (
    <div data-testid="popover">
      {sentenza?.etichetta}
      <button onClick={() => onAdded('d1', 'Pratica')}>Scegli Pratica</button>
      <button onClick={() => onDuplicate('Pratica')}>Scegli doppia</button>
    </div>
  ) : null),
}));

import { DecisionView, type DecisionViewProps } from './DecisionView';
import { buttonClassName } from '../../ui/buttonStyles';

const REF = { corte: 'cassazione' as const, archivio: 'penale' as const, numero: 99999, anno: 2024 };

const FOUND: FetchDecisionAnswer = {
  esito: 'trovata',
  identita: REF,
  attributi: { sezione: '7', tipo: 'sentenza', data_deposito: '2024-03-12' },
  testo: { motivazione: 'RITENUTO IN FATTO\nil ricorrente' },
  fonte: { nome: 'Corte di cassazione — archivio pubblico SentenzeWeb (Italgiure)' },
  avvisi: [{ tipo: 'archivio_dedotto', archivio: 'penale', sezione: '7' }],
};

const WITHHELD: FetchDecisionAnswer = {
  esito: 'trovata',
  identita: { ...REF, archivio: 'civile' },
  attributi: { sezione: '3', tipo: 'ordinanza', data_deposito: '2024-04-22', testo_assente: 'oscuramento' },
  testo: {},
  fonte: { nome: 'Corte di cassazione — archivio pubblico SentenzeWeb (Italgiure)' },
  avvisi: [{ tipo: 'testo_non_disponibile' }],
};

const CONSULTA: FetchDecisionAnswer = {
  esito: 'trovata',
  identita: { corte: 'corte_costituzionale', numero: 1, anno: 2014 },
  attributi: { tipo: 'sentenza', data_decisione: '2013-12-04', data_deposito: '2014-01-13', ecli: 'ECLI:IT:COST:2014:1' },
  testo: { epigrafe: 'ha pronunciato la seguente', motivazione: 'Considerato in diritto', dispositivo: 'per questi motivi' },
  fonte: { nome: 'Corte costituzionale — dati aperti', licenza: 'CC BY-SA 3.0', url: 'https://www.cortecostituzionale.it/scheda-pronuncia/2014/1' },
  avvisi: [],
};

const AMBIGUOUS = {
  esito: 'ambigua' as const,
  candidati: [
    { identita: { corte: 'cassazione' as const, archivio: 'civile' as const, numero: 99999, anno: 2024 }, attributi: { sezione: '3' } },
    { identita: { corte: 'cassazione' as const, archivio: 'penale' as const, numero: 99999, anno: 2024 }, attributi: { sezione: '7' } },
  ],
} satisfies FetchDecisionAnswer;

/** «Altre azioni» (R6): the citation, the link and the downloads are its entries. */
function more(name: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Altre azioni sulla decisione' }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
}

function view(answer: FetchDecisionAnswer | null, props: Partial<DecisionViewProps> = {}) {
  const handlers = { onRetry: vi.fn(), onChooseCandidate: vi.fn(), onOpenPalette: vi.fn() };
  const utils = render(<DecisionView answer={answer} reference={REF} {...handlers} {...props} />);
  return { ...utils, ...handlers };
}

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
});

describe('DecisionView', () => {
  it('shows the decision, its notice and its source', () => {
    view(FOUND);
    // The frontispiece (R6): the court and its section over the title, the title the decision's own name.
    expect(screen.getByText('Corte di cassazione')).toBeInTheDocument();
    expect(screen.getByText('Sez. VII penale')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Sentenza n. 99999/2024' })).toHaveAccessibleDescription(/Corte di cassazione.*Sez\. VII penale/);
    expect(screen.getByText(/la Sez\. VII indicata è quella penale/)).toBeInTheDocument();
    expect(screen.getByText(/Fonte: Corte di cassazione/)).toBeInTheDocument();
  });

  it('draws the decision as an h4 (under the tab\'s h3), focusable by script', () => {
    view(FOUND);
    expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(0);
    const heading = screen.getByRole('heading', { level: 4 });
    expect(heading).toHaveTextContent(/Sentenza n\. 99999\/2024/);
    expect(heading).toHaveAttribute('tabindex', '-1');
  });

  it('names the decision in a quiet line of details where the host\'s row names it already (the dossier, D7a)', () => {
    view(FOUND, { title: 'line' });
    expect(screen.queryByRole('heading')).toBeNull();
    const line = screen.getByText(/Sez\. VII penale · Sentenza n\. 99999\/2024/);
    expect(line.tagName).toBe('P');
    expect(line).toHaveClass('text-sm');
    expect(line).not.toHaveClass('text-xl', 'font-semibold');
    expect(line).toHaveAttribute('data-decision-heading');
  });

  it('announces the loading in a status that is not inside a busy container', () => {
    view(null);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Caricamento della decisione…');
    expect(status.closest('[aria-busy="true"]')).toBeNull();
  });

  it('copies the citation as lawyers write it', async () => {
    view(FOUND);
    more('Copia citazione');
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Cass. pen., sez. VII, sent. dep. 12 marzo 2024, n. 99999');
    expect(await screen.findByText('Citazione copiata')).toBeInTheDocument();
  });

  it('copies a link to the decision on this site', async () => {
    view(FOUND);
    more('Copia collegamento');
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(`${window.location.origin}/sentenze/cassazione-penale/99999/2024`);
    expect(await screen.findByText('Collegamento copiato')).toBeInTheDocument();
  });

  it.each([
    ['there is no clipboard', () => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })],
    ['the clipboard refuses', () => Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true })],
  ])('says so, and logs why, when a copy fails: %s', async (_case, setUp) => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    setUp();
    view(FOUND);
    for (const name of ['Copia citazione', 'Copia collegamento']) {
      more(name);
      expect(await screen.findByText('Copia non riuscita')).toBeInTheDocument();
    }
    expect(screen.queryByText('Citazione copiata')).toBeNull();
    expect(screen.queryByText('Collegamento copiato')).toBeNull();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('adds the decision to a dossier, labelled as lawyers cite it, and tells how it went', async () => {
    view(FOUND);
    expect(screen.queryByTestId('popover')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi al dossier' }));
    expect(screen.getByTestId('popover')).toHaveTextContent('Cass. pen., sez. VII, sent. dep. 12 marzo 2024, n. 99999');
    fireEvent.click(screen.getByRole('button', { name: 'Scegli Pratica' }));
    expect(await screen.findByText('Aggiunta a «Pratica»')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi al dossier' }));
    fireEvent.click(screen.getByRole('button', { name: 'Scegli doppia' }));
    expect(await screen.findByText('Già presente in «Pratica»')).toBeInTheDocument();
  });

  it('holds the copies and the downloads in «Altre azioni», the dossier in words beside it (R6)', () => {
    view(FOUND);
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni sulla decisione' }));
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual([
      'Copia citazione', 'Copia collegamento', 'Scarica PDF', 'Scarica PDF con le mie evidenziazioni e note', 'PDF originale della Corte',
    ]);
    expect(screen.getByRole('button', { name: 'Aggiungi al dossier' })).toBeInTheDocument();
  });

  it('draws the actions it is given beside its own', () => {
    view(FOUND, { actions: <button>Altra azione</button> });
    expect(screen.getByRole('button', { name: 'Altra azione' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Altre azioni sulla decisione' })).toBeInTheDocument();
  });

  it('draws the text slot in place of the plain text, only when the decision has a text', () => {
    const slot = <div data-testid="slot" />;
    const withText = view(FOUND, { textSlot: slot });
    expect(screen.getByTestId('slot')).toBeInTheDocument();
    expect(withText.container.querySelector('.vlx-decision')).toBeNull();
    withText.unmount();
    view(WITHHELD, { textSlot: slot });
    expect(screen.queryByTestId('slot')).toBeNull();
  });

  it('«Apri sulla fonte» only where the source has a page for the decision, and no licence line', () => {
    const cassazione = view(FOUND);
    expect(screen.queryByRole('link', { name: /Apri sulla fonte/ })).toBeNull();
    cassazione.unmount();
    view(CONSULTA);
    expect(screen.getByRole('link', { name: /Apri sulla fonte/ }))
      .toHaveAttribute('href', 'https://www.cortecostituzionale.it/scheda-pronuncia/2014/1');
    // the owner, 8 Oct 2026: the page has no licence line (only the Corte costituzionale's PDF does)
    expect(screen.getByText('Fonte: Corte costituzionale — dati aperti')).toBeInTheDocument();
    expect(screen.queryByText(/licenza|CC BY-SA/i)).toBeNull();
  });

  it.each([
    ['javascript:', 'javascript:alert(1)'],
    ['http', 'http://www.cortecostituzionale.it/scheda-pronuncia/2014/1'],
    ['a protocol-relative address', '//evil.example'],
  ])('draws no «Apri sulla fonte» for a source address that is not https (%s)', (_what, url) => {
    if (CONSULTA.esito !== 'trovata') throw new Error('fixture');
    const { container } = view({ ...CONSULTA, fonte: { ...CONSULTA.fonte, url } });
    expect(screen.queryByRole('link', { name: /Apri sulla fonte/ })).toBeNull();
    for (const anchor of container.querySelectorAll('a')) expect(anchor.getAttribute('href')).not.toBe(url);
    expect(screen.getByText('Fonte: Corte costituzionale — dati aperti')).toBeInTheDocument();
  });

  it('a decision without its text shows its particulars and why, and no text block', () => {
    const { container } = view(WITHHELD);
    expect(screen.getByText('Sez. III civile')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Ordinanza n. 99999/2024' })).toBeInTheDocument();
    expect(screen.getByText(
      'Testo non disponibile presso la fonte: la Corte di cassazione lo indica come in fase di oscuramento dei dati personali.',
    )).toBeInTheDocument();
    expect(container.querySelector('.vlx-decision')).toBeNull();
    // Without a text, no PDF of ours: the menu keeps the copies and the court's own PDF.
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni sulla decisione' }));
    expect(screen.getByRole('menuitem', { name: 'Copia citazione' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Scarica PDF' })).toBeNull();
  });

  it('quotes a cited section as text, never as markup', () => {
    if (FOUND.esito !== 'trovata') throw new Error('fixture');
    const { container } = view({ ...FOUND, avvisi: [{ tipo: 'sezione_non_riconosciuta', citata: '<img src=x onerror=alert(1)>' }] });
    expect(screen.getByText('La sezione indicata («<img src=x onerror=alert(1)>») non è riconoscibile ed è stata ignorata.'))
      .toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });

  describe('two homonyms', () => {
    it('are links to their addresses', () => {
      view(AMBIGUOUS);
      expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
        '/sentenze/cassazione-civile/99999/2024', '/sentenze/cassazione-penale/99999/2024']);
    });

    it('open a candidate in the same tab', () => {
      const { onChooseCandidate } = view(AMBIGUOUS);
      fireEvent.click(screen.getAllByRole('link')[0]);
      expect(onChooseCandidate).toHaveBeenCalledWith(AMBIGUOUS.candidati[0].identita);
    });

    it('leave a modified click to the browser, so it opens as a link should', () => {
      const { onChooseCandidate } = view(AMBIGUOUS);
      const link = screen.getAllByRole('link')[0];
      // whether the view took the click, read after React's handler and before jsdom's (unimplemented)
      // navigation, which is stopped here
      let handled = false;
      const probe = (e: Event) => { handled = e.defaultPrevented; e.preventDefault(); };
      document.addEventListener('click', probe);
      for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
        fireEvent.click(link, init);
        expect(handled).toBe(false);
      }
      expect(onChooseCandidate).not.toHaveBeenCalled();
      fireEvent.click(link);
      expect(handled).toBe(true); // a plain click is handled here
      expect(onChooseCandidate).toHaveBeenCalledTimes(1);
      document.removeEventListener('click', probe);
    });
  });

  it('says why a decision is missing and offers the next year for a penal one in the same tab', () => {
    const { onChooseCandidate } = view({ esito: 'non_trovata', motivo: 'inesistente',
      suggerimento: { corte: 'cassazione', archivio: 'penale', numero: 1399, anno: 2000 } },
    { reference: { corte: 'cassazione', archivio: 'penale', numero: 1399, anno: 1999 } });
    expect(screen.getByText("La decisione n. 1399/1999 non è presente nell'archivio pubblico penale della Cassazione."))
      .toBeInTheDocument();
    const link = screen.getByRole('link', { name: /n\. 1399\/2000/ });
    expect(link).toHaveAttribute('href', '/sentenze/cassazione-penale/1399/2000');
    fireEvent.click(link);
    expect(onChooseCandidate).toHaveBeenCalledWith({ corte: 'cassazione', archivio: 'penale', numero: 1399, anno: 2000 });
  });

  it('names a source that refuses us, says when to try again and links its own search', () => {
    const at = '2026-12-24T11:40:00Z';
    view({ esito: 'fonte_non_raggiungibile', fonte: 'giustizia_amministrativa', riprova_alle: at });
    const time = new Date(at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    expect(screen.getByText(`Il portale della giustizia amministrativa in questo momento rifiuta le nostre richieste: riprova dopo le ${time}.`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Cerca su giustizia-amministrativa.it' });
    expect(link).toHaveAttribute('href', 'https://www.giustizia-amministrativa.it/it/web/guest/decisione-e-pareri');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('says a suspended source is suspended, links its search and offers no «Riprova»', () => {
    view({ esito: 'fonte_non_raggiungibile', fonte: 'giustizia_amministrativa', sospesa: true });
    expect(screen.getByText('La lettura automatica è sospesa per questa fonte: cerca il testo sul sito ufficiale.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cerca su giustizia-amministrativa.it' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Riprova' })).toBeNull();
  });

  it('links no source for a failure of ours', () => {
    view({ esito: 'fonte_non_raggiungibile', fonte: 'rete' });
    expect(screen.queryByRole('link')).toBeNull();
  });

  it.each([
    ['the source does not answer', { esito: 'fonte_non_raggiungibile', fonte: 'cassazione' }, 'L’archivio della Cassazione non risponde in questo momento.'],
    ['a limit of requests is reached', { esito: 'fonte_non_raggiungibile', fonte: 'quota' }, 'Hai raggiunto il limite di richieste: riprova tra un minuto.'],
    ['the request never reached the server', { esito: 'fonte_non_raggiungibile', fonte: 'rete' }, 'Il server non ha risposto: controlla la connessione e riprova.'],
    ['the service failed', { esito: 'fonte_non_raggiungibile', fonte: 'risposta 502' }, 'Il servizio non ha risposto correttamente: riprova tra poco.'],
    ['the login gate answered', { esito: 'fonte_non_raggiungibile', fonte: 'risposta 401' }, 'Il servizio non ha risposto correttamente: riprova tra poco.'],
    ['the route was not found', { esito: 'fonte_non_raggiungibile', fonte: 'risposta 404' }, 'Il servizio non ha risposto correttamente: riprova tra poco.'],
    ['the Corte costituzionale does not answer', { esito: 'fonte_non_raggiungibile', fonte: 'corte_costituzionale' }, 'I dati della Corte costituzionale non rispondono in questo momento.'],
    ['something unexpected happened', { esito: 'errore_interno' }, 'Errore imprevisto: non è stato possibile caricare la decisione.'],
  ])('offers Riprova when %s', (_what, answer, message) => {
    const { onRetry } = view(answer as FetchDecisionAnswer);
    expect(screen.getByText(message)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("a request the route refuses gives the route's reason and sends to the search bar", () => {
    const { onOpenPalette } = view({ esito: 'richiesta_non_valida', errori: { numero: 'Il numero va da 1 a 999999' } });
    expect(screen.getByRole('alert')).toHaveTextContent("La citazione non indica una sentenza leggibile: Il numero va da 1 a 999999.");
    expect(screen.queryByRole('textbox')).toBeNull(); // no lookup form in the view
    fireEvent.click(screen.getByRole('button', { name: 'Cerca nella barra di ricerca' }));
    expect(onOpenPalette).toHaveBeenCalledTimes(1);
  });

  it('keeps 44px touch targets on mobile on its buttons and on the links to choose from', () => {
    const target = ['min-h-[44px]', 'md:min-h-0'];
    const found = view(FOUND);
    for (const name of ['Altre azioni sulla decisione', 'Aggiungi al dossier']) {
      expect(screen.getByRole('button', { name })).toHaveClass(...target);
    }
    found.unmount();
    const failure = view({ esito: 'errore_interno' });
    expect(screen.getByRole('button', { name: 'Riprova' })).toHaveClass(...target);
    failure.unmount();
    const refused = view({ esito: 'richiesta_non_valida', errori: { numero: 'x' } });
    expect(screen.getByRole('button', { name: 'Cerca nella barra di ricerca' })).toHaveClass(...target);
    refused.unmount();
    view(AMBIGUOUS);
    // rifinitura 2: a choice's line is a 44 px target at every width
    for (const link of screen.getAllByRole('link')) expect(link).toHaveClass('min-h-11');
  });

  it('draws its links readable on the dark page', () => {
    const consulta = view(CONSULTA);
    // drawn as the commands beside it (collaudo F25): the secondary button's colours, which have their dark values
    expect(screen.getByRole('link', { name: /Apri sulla fonte/ })).toHaveClass(...buttonClassName('secondary', 'sm').split(/\s+/).filter(Boolean));
    consulta.unmount();
    view(AMBIGUOUS);
    for (const link of screen.getAllByRole('link')) expect(link.querySelector('.font-serif')).toHaveClass('text-ink-900', 'dark:text-ink-50');
  });
});

describe('DecisionView in a dossier\'s «Lettura» (LC55)', () => {
  it('«Aggiungi a questo dossier» adds to that dossier without the popover; a second time says it is there', async () => {
    const { appStore } = await import('../../../store/useAppStore');
    const { ReadingHostContext } = await import('../practice/readingHost');
    const addToDossier = vi.fn();
    appStore.setState({ dossiers: [{ id: 'dos-1', title: 'Ricorso Rossi', createdAt: '', items: [] }], addToDossier });
    const handlers = { onRetry: vi.fn(), onChooseCandidate: vi.fn(), onOpenPalette: vi.fn() };
    render(
      <ReadingHostContext.Provider value={{ search: vi.fn(), dossier: { id: 'dos-1' } }}>
        <DecisionView answer={FOUND} reference={REF} {...handlers} />
      </ReadingHostContext.Provider>,
    );
    expect(screen.queryByRole('button', { name: 'Aggiungi al dossier' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi a questo dossier' }));
    expect(screen.queryByTestId('popover')).toBeNull();
    expect(addToDossier).toHaveBeenCalledWith('dos-1', expect.objectContaining({ corte: 'cassazione', numero: 99999, anno: 2024 }), 'sentenza');
    expect(await screen.findByText('Aggiunta a «Ricorso Rossi»')).toBeInTheDocument();
    appStore.setState({
      dossiers: [{ id: 'dos-1', title: 'Ricorso Rossi', createdAt: '', items: [{ id: 's', addedAt: '', type: 'sentenza', data: { ...REF, etichetta: 'x' } }] }],
    } as never);
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi a questo dossier' }));
    expect(addToDossier).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Già presente in «Ricorso Rossi»')).toBeInTheDocument();
  });

  it('«Aggiungi a questo dossier» is 14 px there, as the rows\' commands (the tests of 16-11); the Corpus keeps 12', async () => {
    const { appStore } = await import('../../../store/useAppStore');
    const { ReadingHostContext } = await import('../practice/readingHost');
    appStore.setState({ dossiers: [{ id: 'dos-1', title: 'Ricorso Rossi', createdAt: '', items: [] }] });
    const handlers = { onRetry: vi.fn(), onChooseCandidate: vi.fn(), onOpenPalette: vi.fn() };
    const hosted = render(
      <ReadingHostContext.Provider value={{ search: vi.fn(), dossier: { id: 'dos-1' } }}>
        <DecisionView answer={FOUND} reference={REF} {...handlers} />
      </ReadingHostContext.Provider>,
    );
    expect(screen.getByRole('button', { name: 'Aggiungi a questo dossier' })).toHaveClass('text-sm/5');
    expect(screen.getByRole('button', { name: 'Aggiungi a questo dossier' })).not.toHaveClass('text-xs/5');
    hosted.unmount();
    render(<DecisionView answer={FOUND} reference={REF} {...handlers} />);
    expect(screen.getByRole('button', { name: 'Aggiungi al dossier' })).toHaveClass('text-xs/5');
  });
});

// The European Court of Human Rights (core design 2026-12-12-ecthr-reader): the Court's own text, in English
// or French, under an Italian label; never a translation.
describe('DecisionView, a judgment of the ECtHR', () => {
  const EDU = { corte: 'corte_edu' as const, numero: 43517, anno: 2009, data: '2013-01-08' };
  const JUDGMENT: FetchDecisionAnswer = {
    esito: 'trovata',
    identita: EDU,
    attributi: {
      sezione: 'II', tipo: 'sentenza', data_decisione: '2013-01-08', ecli: 'ECLI:CE:ECHR:2013:0108JUD004351709',
      parti: 'Alfa e altri c. Italia', cause_riunite: ['43517/09', '46882/09'], lingua_testo: 'fr',
    },
    testo: { epigrafe: 'DEUXIÈME SECTION', motivazione: 'EN FAIT\n1.  Un paragraphe.', dispositivo: 'PAR CES MOTIFS, LA COUR' },
    fonte: { nome: "Corte europea dei diritti dell'uomo — HUDOC", licenza: '© ECHR-CEDH', url: 'https://hudoc.echr.coe.int/fre?i=001-115860' },
    avvisi: [],
  };

  it('names the judgment in Italian, says which language the text is in, and tells the browser', () => {
    const { container } = view(JUDGMENT, { reference: EDU });
    // On the frontispiece the case's name is the title; the rest under it.
    expect(screen.getByText("Corte europea dei diritti dell'uomo")).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent('Alfa e altri c. Italia');
    expect(container.querySelector('[data-decision-state]')).toHaveTextContent(
      "Sentenza · pronunciata l'8 gennaio 2013 · ricorsi riuniti, primo n. 43517/09 · ECLI:CE:ECHR:2013:0108JUD004351709");
    expect(container.querySelector('[data-decision-language]')).toHaveTextContent(
      'Testo originale in francese. La Corte pubblica le sentenze in inglese o in francese: qui non sono riprodotte traduzioni.');
    // an element around the text, with no character of its own (root rule 23)
    const text = container.querySelector('[lang="fr"]');
    expect(text).not.toBeNull();
    expect(text!.textContent).toBe('DEUXIÈME SECTIONEN FAIT1.  Un paragraphe.PAR CES MOTIFS, LA COUR');
    expect(screen.getByText(/Fonte: Corte europea dei diritti dell'uomo — HUDOC · © ECHR-CEDH/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Apri sulla fonte/ })).toHaveAttribute('href', 'https://hudoc.echr.coe.int/fre?i=001-115860');
  });

  it('copies the citation, which carries the case\'s name, and the link with the day', () => {
    view(JUDGMENT, { reference: EDU });
    more('Copia citazione');
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Corte EDU, sez. II, sent. 8 gennaio 2013, Alfa e altri c. Italia, ric. n. 43517/09 e altri');
    more('Copia collegamento');
    expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith(`${window.location.origin}/sentenze/corte-edu/43517/2009?data=2013-01-08`);
  });

  it('keeps it in a dossier under the label with the case\'s name, or with none when the source gave none that is plain', () => {
    view(JUDGMENT, { reference: EDU });
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi al dossier' }));
    expect(screen.getByTestId('popover')).toHaveTextContent('Corte EDU, sez. II, sent. 8 gennaio 2013, Alfa e altri c. Italia, ric. n. 43517/09 e altri');
  });

  it('says nothing of a language when the judgment came without its text, or with one it does not know', () => {
    const { container, unmount } = view({ ...JUDGMENT, testo: {}, avvisi: [{ tipo: 'testo_non_disponibile' }] }, { reference: EDU });
    expect(container.querySelector('[data-decision-language]')).toBeNull();
    expect(screen.getByText('Testo non disponibile presso la fonte.')).toBeInTheDocument();
    unmount();
    const other = view({ ...JUDGMENT, attributi: { ...JUDGMENT.attributi, lingua_testo: 'it' as 'fr' } }, { reference: EDU });
    expect(other.container.querySelector('[data-decision-language]')).toBeNull();
    expect(other.container.querySelector('[lang]')).toBeNull();
  });

  it('says a lone candidate for what it is, not «1 decisioni hanno questi estremi»', () => {
    view({ esito: 'ambigua', candidati: [{ identita: { corte: 'cassazione', sezione_tipo: 'civile', numero: 1, anno: 2024 }, attributi: { tipo: 'ordinanza' } }] } as never);
    expect(screen.getByText(/c’è solo questa decisione/)).toBeInTheDocument();
    expect(screen.queryByText(/hanno questi estremi/)).toBeNull();
  });

  it('offers the judgments of an application to choose from, each with its day', () => {
    const { onChooseCandidate } = view({ esito: 'ambigua', candidati: [
      { identita: { ...EDU, numero: 30814, anno: 2006, data: '2009-11-03' }, attributi: { tipo: 'sentenza', sezione: 'II', parti: 'Alfa c. Italia' } },
      { identita: { ...EDU, numero: 30814, anno: 2006, data: '2011-03-18' }, attributi: { tipo: 'sentenza', sezione: 'grande' } },
    ] }, { reference: { corte: 'corte_edu', numero: 30814, anno: 2006 } });
    const links = screen.getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/sentenze/corte-edu/30814/2006?data=2009-11-03', '/sentenze/corte-edu/30814/2006?data=2011-03-18']);
    // rifinitura 2: what the two share is said once above, each line says what tells it apart
    expect(links[1]).toHaveTextContent('Grande Camera · pronunciata il 18 marzo 2011');
    expect(screen.getByText(/Due decisioni hanno questi estremi/)).toBeInTheDocument();
    fireEvent.click(links[1]);
    expect(onChooseCandidate).toHaveBeenCalledWith({ corte: 'corte_edu', numero: 30814, anno: 2006, data: '2011-03-18' });
  });

  it('names the only judgment of the application when the day cited has none', () => {
    const { onChooseCandidate } = view(
      { esito: 'non_trovata', motivo: 'inesistente', suggerimento: { ...EDU, numero: 43395, data: '2017-02-23' } },
      { reference: { ...EDU, numero: 43395, data: '2013-01-09' } });
    expect(screen.getByText(/Nessuna sentenza del 9 gennaio 2013 sul ricorso n\. 43395\/09 in HUDOC/)).toBeInTheDocument();
    expect(screen.queryByText(/decisioni penali/)).toBeNull();
    const link = screen.getByRole('link', { name: 'sentenza del 23 febbraio 2017' });
    expect(link).toHaveAttribute('href', '/sentenze/corte-edu/43395/2009?data=2017-02-23');
    fireEvent.click(link);
    expect(onChooseCandidate).toHaveBeenCalledWith({ corte: 'corte_edu', numero: 43395, anno: 2009, data: '2017-02-23' });
  });
});
