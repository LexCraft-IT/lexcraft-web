import { beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import gdpr from './__fixtures__/gdpr.json';

const h = vi.hoisted(() => ({ legalFetch: vi.fn() }));
vi.mock('../../../services/legalFetch', () => ({ legalFetch: h.legalFetch }));

import { RecitalsPage } from './RecitalsPage';
import { clearRecitalsCache } from './recitalsCache';
import { actOfAddress, recitalsPath, typedRecital } from './recitalsAddress';
import { citeRecital, hasRecitals, recitalUnitLabel } from '../../../utils/sources/recital';

const GDPR = { tipo_atto: 'Regolamento UE', numero_atto: '679', data: '2016-04-27' };
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const open = (path = recitalsPath(GDPR)) => render(<MemoryRouter initialEntries={[path]}><RecitalsPage /></MemoryRouter>);
const field = () => screen.getByRole('searchbox');
const numbers = () => screen.getAllByRole('heading', { level: 2 }).map((x) => x.textContent);

beforeEach(() => {
  clearRecitalsCache();
  h.legalFetch.mockReset().mockImplementation(async () => answer(gdpr));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  Element.prototype.scrollIntoView = vi.fn();
});

describe('the address of an act\'s recitals', () => {
  it('carries the act alone, in one spelling, and is read back', () => {
    expect(recitalsPath(GDPR)).toBe('/considerando?tipo=regolamento+ue&anno=2016&numero=679');
    expect(actOfAddress(new URLSearchParams('tipo=regolamento+ue&anno=2016&numero=679&n=26')))
      .toEqual({ tipo_atto: 'regolamento ue', numero_atto: '679', data: '2016' });
    for (const bad of ['', 'tipo=legge&anno=1990&numero=241', 'tipo=direttiva+ue&anno=20x6&numero=1', 'tipo=direttiva+ue&anno=2016']) {
      expect(actOfAddress(new URLSearchParams(bad))).toBeNull();
    }
  });

  it('is offered on regulations and directives alone', () => {
    expect(hasRecitals(GDPR)).toBe(true);
    expect(hasRecitals({ tipo_atto: 'direttiva ue', numero_atto: '2555', data: '2022' })).toBe(true);
    expect(hasRecitals({ tipo_atto: 'TFUE', data: '' })).toBe(false);
    expect(hasRecitals({ tipo_atto: 'legge', numero_atto: '241', data: '1990' })).toBe(false);
  });

  it.each([['26', '26'], ['(26)', '26'], ['cons. 26', '26'], ['considerando n. 26', '26'], ['026', '26'], ['0', null], ['dati 26', null], ['', null]])(
    'a number typed «%s»', (typed, number) => expect(typedRecital(typed)).toBe(number));
});

describe('the labels are the convention\'s', () => {
  let root = __dirname;
  while (!existsSync(join(root, 'conventions', 'sources', 'golden.json'))) root = dirname(root);
  const { recitals } = JSON.parse(readFileSync(join(root, 'conventions', 'sources', 'golden.json'), 'utf8')) as {
    recitals: Array<{ id: string; input: { tipo_atto: string; numero_atto: string; data: string; considerando: string }; labels: Record<string, { value: string }> }>;
  };
  it('has cases', () => expect(recitals.length).toBeGreaterThan(1));
  it.each(recitals.map((c) => [c.id, c] as const))('%s', (_id, { input, labels }) => {
    expect(citeRecital(input, input.considerando)).toBe(labels.citation.value);
    expect(recitalUnitLabel(input.considerando)).toBe(labels.unit.value);
  });
});

describe('the recitals\' page', () => {
  it('asks once for the act and draws each text as it is (root rule 23), with the line that says what it is', async () => {
    const { unmount } = open();
    expect(await screen.findByRole('heading', { name: 'Considerando 26' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Considerando · reg. (UE) 2016/679');
    expect(screen.getByText('Considerando: non è una disposizione vincolante, orienta l’interpretazione degli articoli.')).toBeInTheDocument();
    expect([...document.querySelectorAll('[data-recital-text]')].map((x) => x.textContent))
      .toEqual(gdpr.recitals.map((r) => r.text.replace(/\n/g, '')));
    expect(gdpr.recitals.some((r) => r.text.includes('\n'))).toBe(true);
    // T213: nothing beside the list, it is as wide as the page's column (the wide measure), as the search over it.
    const list = document.querySelector('[data-recital]')?.closest('ol') as HTMLElement;
    expect(list.closest('[data-page-width]')).toHaveAttribute('data-page-width', 'source');
    expect(list).toHaveClass('max-w-reading', 'md:max-w-none');
    expect(JSON.parse(h.legalFetch.mock.calls[0][1].body)).toEqual({ act_type: 'regolamento ue', act_number: '679', date: '2016' });
    unmount();
    open();
    await screen.findByRole('heading', { name: 'Considerando 26' });
    expect(h.legalFetch).toHaveBeenCalledTimes(1);
  });

  it('goes to a number, and says when the act has none of that number', async () => {
    open();
    await screen.findByRole('heading', { name: 'Considerando 26' });
    fireEvent.change(field(), { target: { value: '26' } });
    expect(numbers()).toHaveLength(3);
    fireEvent.submit(field().closest('form')!);
    expect(document.querySelector('[data-recital="26"]')).toHaveFocus();
    fireEvent.change(field(), { target: { value: '200' } });
    fireEvent.submit(field().closest('form')!);
    expect(screen.getByText('Reg. (UE) 2016/679 ha 3 considerando: il 200 non c’è.')).toBeInTheDocument();
  });

  it('opens on the recital its address names', async () => {
    open(recitalsPath(GDPR, '19'));
    await screen.findByRole('heading', { name: 'Considerando 19' });
    // The focus follows the list's drawing, in an effect: waited for, not assumed on the same tick (it raced in CI).
    await waitFor(() => expect(document.querySelector('[data-recital="19"]')).toHaveFocus());
  });

  it('keeps the recitals that hold a word, accents or not', async () => {
    open();
    await screen.findByRole('heading', { name: 'Considerando 26' });
    fireEvent.change(field(), { target: { value: 'ANONIME' } });
    expect(numbers()).toEqual(['Considerando 26']);
    expect(screen.getByText('1 di 3 considerando')).toBeInTheDocument();
    fireEvent.change(field(), { target: { value: 'zzz' } });
    expect(screen.getByText('Nessun considerando contiene queste parole.')).toBeInTheDocument();
  });

  it('says when the act has none, and a failure can be tried again; neither is kept', async () => {
    h.legalFetch.mockImplementationOnce(async () => answer({ error: 'x' }, 500));
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    expect(await screen.findByRole('heading', { name: 'Considerando 26' })).toBeInTheDocument();
    clearRecitalsCache();
    h.legalFetch.mockImplementationOnce(async () => answer({ recitals: [], count: 0, url: gdpr.url }));
    open('/considerando?tipo=direttiva+ue&anno=1995&numero=46');
    expect(await screen.findByText('Non trovo considerando numerati nella pagina della Gazzetta ufficiale di questo atto.')).toBeInTheDocument();
  });

  it('asks nothing for an address that names no act of the Union', () => {
    open('/considerando?tipo=legge&anno=1990&numero=241');
    expect(screen.getByText('Questo indirizzo non indica un regolamento o una direttiva dell’Unione.')).toBeInTheDocument();
    expect(h.legalFetch).not.toHaveBeenCalled();
  });
});
