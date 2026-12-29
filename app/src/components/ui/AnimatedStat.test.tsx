import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AnimatedStat } from './AnimatedStat';

describe('AnimatedStat', () => {
  it('announces the final value at once, whatever the animation shows', () => {
    render(<AnimatedStat label="Scadenze aperte" value={7} hint="Prossima: 22 dicembre" />);
    expect(screen.getByText('Scadenze aperte')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText(/Prossima: 22 dicembre/)).toBeInTheDocument();
  });
});
