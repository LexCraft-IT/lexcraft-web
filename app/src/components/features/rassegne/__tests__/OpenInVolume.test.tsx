import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { OpenInVolume } from '../OpenInVolume';
import type { RassegnePasso } from '../types';

/** An invented passage: no text of the reviews enters the repository. */
const PASSO: RassegnePasso = {
  id: 'massimario|96|9111|3', anno: 2024, archivio: 'civile',
  volume: { id: 96, numero: 1, titolo: 'Massimario 2024 CIVILE Vol. 1' },
  parte: null,
  capitolo: { nome: 'CAPITOLO I', titolo: 'LA RESPONSABILITÀ' },
  sezione: { id: 9111, numero: '2', titolo: 'Il danno.' },
  autori: [],
  url: 'https://example.invalid/rassegne/9111',
  testo: 'Il danno da perdita di chance è risarcibile.',
  evidenziazioni: [], pronunce: [], fonte: 'Ufficio del Massimario',
};

/** Where the link leads: the address and what travelled with it. */
function Arrived() {
  const location = useLocation();
  return <p data-testid="arrived">{location.pathname}{location.search} {JSON.stringify(location.state)}</p>;
}

describe('«Apri nel volume»', () => {
  it('opens the chapter that holds the passage, the passage travelling as the navigation\'s state and nothing else', async () => {
    render(
      <MemoryRouter initialEntries={['/rassegne']}>
        <Routes>
          <Route path="/rassegne" element={<OpenInVolume passo={PASSO} />} />
          <Route path="/rassegne/volumi/:volume/:sezione" element={<Arrived />} />
        </Routes>
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: 'Apri nel volume' });
    // the address: the volume and the section, never the passage's words
    expect(link).toHaveAttribute('href', '/rassegne/volumi/96/9111');
    await userEvent.click(link);
    expect(screen.getByTestId('arrived')).toHaveTextContent('/rassegne/volumi/96/9111 {"passo":"massimario|96|9111|3"}');
  });
});
