import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReviewHeatmap } from './ReviewHeatmap';

describe('ReviewHeatmap', () => {
  it('announces the same facts in words, without a judgement', () => {
    render(<ReviewHeatmap days={[{ date: '2026-12-01', count: 0 }, { date: '2026-12-02', count: 12 }]} />);
    expect(screen.getByText(/12 schede ripassate in 1 giorno su 2/)).toBeInTheDocument();
    expect(screen.getByText(/2026-12-02, 12 schede/)).toBeInTheDocument();
  });
});
