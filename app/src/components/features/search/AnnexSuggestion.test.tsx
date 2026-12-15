import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AnnexSuggestion } from './AnnexSuggestion';
import type { AnnexMetadata } from '../../../types';

const annexes: AnnexMetadata[] = [
  { number: null, label: 'Dispositivo', article_count: 2, article_numbers: ['1', '2'] },
  { number: '2', label: 'Codice civile', article_count: 2969, article_numbers: ['1', '2'] },
] as AnnexMetadata[];

describe('AnnexSuggestion', () => {
  it('«Vai» asks for the suggested annex and the notice goes once the article is there', async () => {
    const load = vi.fn<(n: string | null) => Promise<string>>(async () => '1');
    function Host() {
      const [annex, setAnnex] = useState<string | null>(null);
      return (
        <AnnexSuggestion articleNumber="1" currentAnnex={annex} annexes={annexes}
          onSwitchAnnex={async (n) => { const found = await load(n); setAnnex(n); return found; }} />
      );
    }
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: /Vai/ }));
    expect(load).toHaveBeenCalledWith('2');
    await waitFor(() => expect(screen.queryByText(/Cercavi/)).toBeNull());
  });
});
