import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DeadlineStepsTimeline } from './DeadlineStepsTimeline';

describe('DeadlineStepsTimeline', () => {
  it('keeps the calculation steps as an ordered, announced list', () => {
    render(<DeadlineStepsTimeline id="steps" steps={['Notifica il 2 gennaio', 'Termine il 1 febbraio']} />);
    expect(screen.getByText(/Notifica il 2 gennaio/)).toBeInTheDocument();
    expect(screen.getByText(/Passo 2 di 2/)).toBeInTheDocument();
    expect(document.getElementById('steps')?.tagName).toBe('OL');
  });
});
