import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PracticeEyebrow, PracticeHead } from './PracticeHead';
import { closeWorkEvent, resetWork, workStore } from './workStore';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';
import type { WorkPracticeCard } from '../../../types/work';

let api: ReturnType<typeof fakeWorkApi>;

const judge = { ...fx.partyClient, id: 'party-judge', role: 'judge' as const, side: 'neutral' as const, subject: { id: 's-judge', kind: 'person' as const, name: 'dott. Greco Esempio' } };

beforeEach(() => {
  resetWork();
  workStore.setState({ gate: { state: 'present', status: fx.status } });
  api = fakeWorkApi({
    'GET /work/practices/P-001/parties': { data: { items: [fx.partyClient, fx.partyCounterparty, judge], conflicts: [] } },
    'GET /work/rules': { data: { rules: [{ ...fx.ruleValidated, reference: 'art. 183, sesto comma, n. 1, c.p.c.' }] } },
  });
});
afterEach(() => {
  api.restore();
  closeWorkEvent();
});

const renderHead = (card: WorkPracticeCard) => render(<MemoryRouter><PracticeHead card={card} /></MemoryRouter>);
const box = (label: string) => screen.getByText(label, { selector: 'dt' }).parentElement!;

describe('PracticeHead — a practice in four boxes (R9)', () => {
  it('says the client with its role, the authority with its section and judge, the R.G. with its rite', async () => {
    renderHead(fx.practiceCard);
    const facts = screen.getByLabelText('La pratica in breve');
    expect(within(facts).getAllByRole('term').map((term) => term.textContent)).toEqual(['Cliente', 'Autorità', 'R.G.', 'Prossimo termine']);
    expect(box('Cliente')).toHaveTextContent('Società Alfa Esempio S.r.l.attore');
    expect(box('Autorità')).toHaveTextContent('Tribunale di Esempiopoli');
    // The section as it is written when it already says «Sezione»; the judge once the parties are read.
    expect(await within(box('Autorità')).findByText('Sezione II · giudice dott. Greco Esempio')).toBeInTheDocument();
    expect(box('R.G.')).toHaveTextContent('1234/2027Ordinario');
  });

  it('the next term is the earliest open event with a date, a past one included, with how far it is', () => {
    renderHead(fx.practiceCard);
    const next = box('Prossimo termine');
    // The card's own «next event» is the hearing in eight days; the expired payment comes before it.
    expect(within(next).getByRole('button', { name: 'Pagamento del contributo unificato, ven 5 mar' })).toBeInTheDocument();
    expect(within(next).getByText('scaduto da 5 giorni')).toHaveAttribute('data-term', 'overdue');
    // «Scaduto» is said by the count, not a second time by the alarm.
    expect(within(next).queryByText('Scaduto')).toBeNull();
  });

  it('with nothing dated to come, an open event with no date is the next term: said «senza data», once, with no count of days', () => {
    renderHead({ ...fx.practiceCard, events: [fx.eventFiled, fx.eventNoDate], alarm: fx.eventNoDate.alarm });
    const next = box('Prossimo termine');
    expect(within(next).getByRole('button', { name: 'Termine da fissare' })).toBeInTheDocument();
    expect(within(next).getByText('senza data')).toHaveAttribute('data-term', 'overdue');
    // The practice's alarm says the same thing: not a second time in words.
    expect(within(next).queryByText('Senza data')).toBeNull();
  });

  it('a dated event to come always comes before one with no date; the alarm then stays in words', () => {
    renderHead({ ...fx.practiceCard, events: [fx.eventNoDate, fx.eventHearing], alarm: fx.eventNoDate.alarm });
    const next = box('Prossimo termine');
    expect(within(next).getByRole('button', { name: 'Prima udienza, gio 18 mar, ore 9:30' })).toBeInTheDocument();
    expect(within(next).queryByText('senza data')).toBeNull();
    expect(within(next).getByText('Senza data')).toBeInTheDocument();
  });

  it('a term a rule computed names the rule\'s norm and the hearing it is counted from; its words open the event', async () => {
    const card = { ...fx.practiceCard, events: [fx.eventHearing, fx.eventComputed].map((event) => (event.code === 'E-0001' ? { ...event, open: false, status: 'held' as const } : event)), alarm: null };
    renderHead(card);
    const next = box('Prossimo termine');
    expect(within(next).getByRole('button', { name: 'Memoria ex art. 183, sesto comma, n. 1, sab 17 apr' })).toBeInTheDocument();
    expect(within(next).getByText('tra 38 giorni')).toHaveAttribute('data-term', 'later');
    expect(await within(next).findByText('art. 183, sesto comma, n. 1, c.p.c. · calcolato dall’udienza del 18 marzo 2027')).toBeInTheDocument();
    fireEvent.click(within(next).getByRole('button'));
    expect(workStore.getState().eventCode).toBe('E-0002');
  });

  it('a hearing says its time; another alarm than «overdue» is said in words', () => {
    renderHead({ ...fx.practiceCard, events: [fx.eventHearing], alarm: { code: 'hearing_without_outcome', text: 'Udienza senza esito', daysPast: 7 } });
    const next = box('Prossimo termine');
    expect(within(next).getByRole('button', { name: 'Prima udienza, gio 18 mar, ore 9:30' })).toBeInTheDocument();
    expect(within(next).getByText('Udienza senza esito')).toBeInTheDocument();
    // No rule computed it: the rules are not asked.
    expect(api.work()).not.toContain('GET /work/rules');
  });

  it('a box with nothing to say says what is missing, never a dash alone', () => {
    renderHead({ ...fx.practiceCard, practice: { ...fx.practiceActive, parties: { client: null, counterparty: null } }, proceedings: [], events: [], alarm: null });
    expect(box('Cliente')).toHaveTextContent('Non indicatoAggiungilo tra le parti');
    expect(box('Autorità')).toHaveTextContent('Nessun procedimentoAggiungilo in «Procedimenti»');
    expect(box('R.G.')).toHaveTextContent('Non indicato');
    expect(box('Prossimo termine')).toHaveTextContent('Nessun evento in arrivo');
    expect(box('Prossimo termine').querySelector('[data-term]')).toBeNull();
  });

  it('an out-of-court matter names its type in the place of a court; other proceedings are counted', () => {
    const outOfCourt = { ...fx.proceedingCivil, court: null, section: null, docketNumber: null, rite: null, type: 'Stragiudiziale' };
    renderHead({ ...fx.practiceCard, proceedings: [outOfCourt, { ...fx.proceedingCivil, code: 'P-001-B' }] });
    expect(box('Autorità')).toHaveTextContent('Stragiudiziale');
    expect(box('Autorità')).toHaveTextContent('e un altro procedimento');
  });

  it('a closed practice waits for nothing', () => {
    renderHead({ ...fx.practiceCard, practice: { ...fx.practiceActive, status: 'closed' } });
    expect(box('Prossimo termine')).toHaveTextContent('Pratica chiusa');
  });
});

describe('PracticeEyebrow — the line over the title', () => {
  it('says the code and the state: green while the practice is worked on, plain otherwise', () => {
    const { rerender } = render(<PracticeEyebrow card={fx.practiceCard} />);
    expect(screen.getByText('P-001')).toBeInTheDocument();
    expect(screen.getByText('Attiva')).toHaveAttribute('data-tone', 'done');
    rerender(<PracticeEyebrow card={{ ...fx.practiceCard, practice: { ...fx.practiceActive, status: 'suspended' } }} />);
    expect(screen.getByText('Sospesa')).toHaveAttribute('data-tone', 'later');
  });
});
