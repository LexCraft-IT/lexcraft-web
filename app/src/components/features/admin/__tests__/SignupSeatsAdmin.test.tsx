import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const service = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock('../../../../services/adminService', () => ({
  getSignupSeats: () => service.get(),
  setSignupLimits: (limits: unknown) => service.set(limits),
}));

import { SignupSeatsAdmin } from '../SignupSeatsAdmin';

const FREE = { accounts: 15, unconfirmed: 0, mails: 2, mailsPerDay: null, taken: 15, seats: null, loadLimit: null, load: 4, open: true, closedBy: [], alerts: false };

beforeEach(() => {
  service.get.mockReset().mockResolvedValue(FREE);
  service.set.mockReset();
});

describe('«Iscrizioni» in Amministrazione (G-874)', () => {
  it('says there are no limits, and sets them', async () => {
    service.set.mockResolvedValue({ ...FREE, seats: 100, loadLimit: 85 });
    render(<SignupSeatsAdmin />);
    expect(await screen.findByText('Aperte, senza limiti')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Posti'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('Soglia di carico (%)'), { target: { value: '85' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva i limiti' }));
    expect(await screen.findByText('Limiti salvati.')).toBeInTheDocument();
    expect(service.set).toHaveBeenCalledWith({ seats: 100, loadLimit: 85 });
    expect(screen.getByText('15 su 100')).toBeInTheDocument();
  });

  it('an empty field is no limit; a wrong one is not sent', async () => {
    service.get.mockResolvedValue({ ...FREE, seats: 10 });
    service.set.mockResolvedValue(FREE);
    render(<SignupSeatsAdmin />);
    const seats = await screen.findByLabelText('Posti');
    fireEvent.change(seats, { target: { value: '1,5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva i limiti' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('numero intero');
    fireEvent.change(seats, { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Soglia di carico (%)'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva i limiti' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('da 30 a 400');
    expect(service.set).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Soglia di carico (%)'), { target: { value: '' } });
    fireEvent.change(seats, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva i limiti' }));
    await screen.findByText('Limiti salvati.');
    expect(service.set).toHaveBeenCalledWith({ seats: null, loadLimit: null });
  });

  it('says why sign-up is closed, and what waits for a confirmation', async () => {
    service.get.mockResolvedValue({ ...FREE, unconfirmed: 3, mails: 70, mailsPerDay: 100, taken: 16, seats: 16, loadLimit: 85, load: 120, open: false, closedBy: ['seats', 'load', 'mail'] });
    render(<SignupSeatsAdmin />);
    expect(await screen.findByText('Chiuse: posti finiti, email di oggi finite e carico oltre la soglia')).toBeInTheDocument();
    expect(screen.getByText('70 su 100')).toBeInTheDocument();
  });
});
