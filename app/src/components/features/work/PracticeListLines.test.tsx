import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import * as fx from './__fixtures__';
import { PracticeNextEvent } from './PracticeListLines';

const entry = (next?: typeof fx.eventHearing) => ({ practice: fx.practiceActive, next, alarm: false });

describe('PracticeNextEvent', () => {
  it('says the day and how far it is', () => {
    render(<PracticeNextEvent entry={entry(fx.eventHearing)} today={fx.TODAY} eventsRead />);
    expect(screen.getByText('18/03/2027 · Prima udienza')).toBeInTheDocument();
  });

  it('says «Senza data» for an event with no date, and no count of days', () => {
    const { container } = render(<PracticeNextEvent entry={entry(fx.eventNoDate)} today={fx.TODAY} eventsRead />);
    expect(screen.getByText('Senza data · Termine da fissare')).toBeInTheDocument();
    expect(container).not.toHaveTextContent(/giorn|tra \d|scadut/i);
  });

  it('says nothing is coming only where it was read, and nothing at all while it is not', () => {
    const { container, rerender } = render(<PracticeNextEvent entry={entry()} today={fx.TODAY} eventsRead />);
    expect(container).toHaveTextContent('Nessun evento in arrivo');
    rerender(<PracticeNextEvent entry={entry()} today={fx.TODAY} eventsRead={false} />);
    expect(container).toBeEmptyDOMElement();
  });
});
