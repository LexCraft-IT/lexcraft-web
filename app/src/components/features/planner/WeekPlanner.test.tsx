import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Task } from '../../../types/tasks';
import { WeekPlanner } from './WeekPlanner';

// Invented tasks only.
const root: Task = {
  id: 'a',
  title: 'Bozza inventata',
  description: null,
  priority: 4,
  labels: [],
  position: 1,
  parentId: null,
  dossierId: null,
  dossierItemId: null,
  plannedDate: '2026-12-21',
  plannedTime: null,
  dueDate: '2026-12-28',
  dueTime: null,
  recurrence: null,
  recurrenceFrom: 'pianificata',
  origin: 'lavoro',
  completedAt: null,
  deletedAt: null,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};
const child: Task = { ...root, id: 'b', title: 'Sottocompito inventato', parentId: 'a', plannedDate: '2026-12-22' };
const days = ['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'];

describe('WeekPlanner', () => {
  it('shows the card on its planned day, says how many subtasks follow, and moves by keyboard', () => {
    const onReschedule = vi.fn();
    render(<WeekPlanner tasks={[root, child]} today="2026-12-19" days={days} onReschedule={onReschedule} />);
    expect(screen.getByText('Bozza inventata')).toBeInTheDocument();
    expect(screen.getByText('1 sottocompito segue')).toBeInTheDocument();
    expect(screen.queryByText('Sottocompito inventato')).not.toBeInTheDocument();
    expect(screen.getByText(/gli eventi dell'agenda di Work non compaiono/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /giorno dopo/ }));
    expect(onReschedule).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), '2026-12-22');
  });
});
