import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../../../services/corsiService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../services/corsiService')>();
  return { ...actual, corsiService: { declaration: vi.fn(), acceptDeclaration: vi.fn() } };
});
vi.mock('../../../../features/connections/connectionsService', () => ({ connectionsService: { listConnectedApps: vi.fn(async () => []) } }));
vi.mock('../../../../store/assistantProposals', () => ({ loadAssistantFeatures: vi.fn(async () => {}), resetAssistantProposals: vi.fn() }));

import { corsiService } from '../../../../services/corsiService';
import { resetUserState } from '../../../../services/userDataReset';
import { coursesSwitchStore } from './coursesSwitch';
import { EMPTY_BRIEF, forgetCourseBrief, readCourseBrief } from './courseBrief';
import { NewCoursePage } from './NewCoursePage';
import { declaration } from './__fixtures__/corsi';

const draw = () => render(<MemoryRouter><NewCoursePage /></MemoryRouter>);
const request = () => screen.getByRole('region', { name: 'La richiesta per il tuo assistente' });

beforeEach(() => {
  forgetCourseBrief();
  coursesSwitchStore.setState({ state: 'on' });
  vi.mocked(corsiService.declaration).mockResolvedValue(declaration(true));
});

describe('«Nuovo percorso»', () => {
  it('writes the request as the answers come, and shortens what is missing', async () => {
    const user = userEvent.setup();
    draw();
    expect(within(request()).getByText(/Mancano 9 risposte/)).toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Materia' }), 'Diritto tributario');
    await user.type(screen.getByRole('textbox', { name: 'Argomento' }), 'L’accertamento');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Obiettivo' }), 'Esame di avvocato');
    await user.click(screen.getByRole('checkbox', { name: 'Non ho una scadenza' }));
    await user.click(screen.getByRole('radio', { name: 'Parto da zero' }));
    await user.type(screen.getByRole('spinbutton', { name: 'Minuti al giorno' }), '30');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Giorni a settimana' }), '5');
    await user.type(screen.getByRole('textbox', { name: 'I tuoi materiali, uno per riga' }), 'Dispensa');
    expect(within(request()).getByText(/Manca una risposta/)).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Ho il diritto di usare questi materiali/ }));
    expect(within(request()).getByText(/C’è tutto/)).toBeInTheDocument();
    expect(request()).toHaveTextContent('Diritto tributario (codice DIRITTO_TRIBUTARIO)');
    expect(request()).toHaveTextContent('30 minuti al giorno, 5 giorni a settimana');
  });

  it('takes the focus to the field of a missing answer', async () => {
    const user = userEvent.setup();
    draw();
    await user.click(within(request()).getByRole('button', { name: 'l’argomento' }));
    expect(screen.getByRole('textbox', { name: 'Argomento' })).toHaveFocus();
  });

  it('keeps the draft for the next visit, and forgets it when the session ends', async () => {
    const user = userEvent.setup();
    const { unmount } = draw();
    await user.type(screen.getByRole('textbox', { name: 'Argomento' }), 'Il pegno');
    unmount();
    draw();
    expect(screen.getByRole('textbox', { name: 'Argomento' })).toHaveValue('Il pegno');
    resetUserState();
    expect(readCourseBrief()).toEqual(EMPTY_BRIEF);
  });

  it('says that the declaration comes first, until it is accepted', async () => {
    vi.mocked(corsiService.declaration).mockResolvedValue(declaration(false));
    draw();
    expect(await screen.findByText(/Prima accetta la dichiarazione/)).toBeInTheDocument();
  });

  it('says nothing of it once accepted', async () => {
    draw();
    await waitFor(() => expect(corsiService.declaration).toHaveBeenCalled());
    expect(screen.queryByText(/Prima accetta la dichiarazione/)).toBeNull();
  });
});
