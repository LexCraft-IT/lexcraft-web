import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { CorteCostMassimeAnswer } from '../../../../types/decisions';

vi.mock('../../../../services/corteCostMassimeService');
import { searchCorteCostMassime } from '../../../../services/corteCostMassimeService';
import { firstCorteCostMassime, massimeRole } from '../../../../utils/corteCostMassimeCache';
import { PREVIEW_DELAY_MS } from './caseLawPreviewMemory';
import { CorteCostMassimeVoice } from './CorteCostMassimeVoice';

const service = vi.mocked(searchCorteCostMassime);
const answer = (totale: number): CorteCostMassimeAnswer => ({
  esito: 'risultati', urn: 'u', pagina: 1, per_pagina: 20, totale, per_ruolo: { norma: totale, parametro: 0 }, massime: [],
  fonte: { nome: '', licenza: '', url: '' }, attribuzione: '', aggiornato_al: null,
});
const show = (props: Partial<Parameters<typeof CorteCostMassimeVoice>[0]> = {}) =>
  render(<CorteCostMassimeVoice articleUrn="u" active onOpen={vi.fn()} {...props} />);
const wait = () => act(async () => { vi.advanceTimersByTime(PREVIEW_DELAY_MS); });

beforeEach(() => { vi.useFakeTimers(); service.mockReset(); });
afterEach(() => { vi.useRealTimers(); });

describe('CorteCostMassimeVoice (G-847)', () => {
  it('counts the massime after a second of reading, and the count opens the index, which asks nothing again', async () => {
    service.mockResolvedValue(answer(17629));
    const onOpen = vi.fn();
    show({ onOpen, ruolo: 'parametro' });
    expect(service).not.toHaveBeenCalled();
    await wait();
    fireEvent.click(screen.getByRole('button', { name: '17.629 massime della Corte costituzionale' }));
    expect(onOpen).toHaveBeenCalled();
    await firstCorteCostMassime('u', 'parametro');
    expect(service).toHaveBeenCalledExactlyOnceWith('u', 1, 'parametro');
  });

  it('draws nothing with no massima, or without an answer, which is asked again', async () => {
    service.mockResolvedValueOnce(answer(0));
    const { container, unmount } = show();
    await wait();
    expect(container).toBeEmptyDOMElement();
    unmount();
    service.mockResolvedValue({ esito: 'fonte_non_raggiungibile', fonte: 'x' });
    const other = show({ articleUrn: 'v' });
    await wait();
    expect(other.container).toBeEmptyDOMElement();
    await firstCorteCostMassime('v');
    expect(service).toHaveBeenCalledTimes(3);
  });

  it('a closed voice asks nothing', async () => {
    show({ active: false });
    await wait();
    expect(service).not.toHaveBeenCalled();
  });

  it('asks the Costituzione\'s articles as parameters', () => {
    expect(massimeRole('Costituzione')).toBe('parametro');
    expect(massimeRole('codice civile')).toBeUndefined();
  });
});
