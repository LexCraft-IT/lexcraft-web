import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WorkPartiSection } from './WorkPartiSection';

describe('Parti', () => {
  it('says «in arrivo» for the practice', () => {
    render(<WorkPartiSection practice="P-001" />);
    expect(screen.getByRole('heading', { name: 'Parti' })).toBeInTheDocument();
    expect(screen.getByText(/In arrivo.*P-001/)).toBeInTheDocument();
  });
});
