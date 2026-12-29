import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Task } from '../../../types/tasks';
import { RiskFirstSection } from './RiskFirstSection';

// Invented tasks only.
const base: Task = {
  id: 'a',
  title: 'Deposito inventato',
  description: null,
  priority: 4,
  labels: [],
  position: 1,
  parentId: null,
  dossierId: null,
  dossierItemId: null,
  plannedDate: '2026-12-16',
  plannedTime: null,
  dueDate: '2026-12-17',
  dueTime: null,
  recurrence: null,
  recurrenceFrom: 'pianificata',
  origin: 'lavoro',
  completedAt: null,
  deletedAt: null,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};

describe('RiskFirstSection', () => {
  it('flags the most at-risk first, with the reason in words', () => {
    render(<RiskFirstSection tasks={[base]} today="2026-12-19" />);
    expect(screen.getByRole('heading', { name: /Da guardare ora/ })).toBeInTheDocument();
    expect(screen.getByText(/scaduto da 2 giorni/)).toBeInTheDocument();
  });

  it('draws nothing when nothing is at risk', () => {
    const { container } = render(
      <RiskFirstSection tasks={[{ ...base, dueDate: '2027-02-01', plannedDate: '2027-01-30' }]} today="2026-12-19" />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
