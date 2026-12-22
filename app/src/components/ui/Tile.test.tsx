import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Tile, TileTitle } from './Tile';

describe('Tile', () => {
  it('is the shared box: the card paper, hairline, corners, shadow and padding, with a serif title', () => {
    render(
      <Tile data-testid="tile" className="extra">
        <TileTitle>Riprendi</TileTitle>
      </Tile>,
    );
    const tile = screen.getByTestId('tile');
    expect(tile).toHaveClass('bg-card', 'rounded-lg', 'shadow-sm', 'p-6', 'extra');
    expect(screen.getByRole('heading', { level: 2, name: 'Riprendi' })).toHaveClass('font-serif');
  });

  it('draws the title as an h3 when the outline asks', () => {
    render(<TileTitle as="h3">Oggi</TileTitle>);
    expect(screen.getByRole('heading', { level: 3 })).toHaveClass('font-serif');
  });
});
