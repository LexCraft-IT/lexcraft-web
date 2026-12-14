import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PageTabs } from './PageTabs';
import { pageTabId } from './pageTabId';

type Id = 'quadro' | 'procedimenti' | 'documenti';
const TABS = [
  { id: 'quadro' as const, label: 'Quadro' },
  { id: 'procedimenti' as const, label: 'Procedimenti', count: 1 },
  { id: 'documenti' as const, label: 'Atti e documenti', count: 3, alert: true },
];

function Page({ onChange = () => {} }: { onChange?: (id: Id) => void }) {
  const [value, setValue] = useState<Id>('quadro');
  return (
    <>
      <PageTabs tabs={TABS} value={value} onChange={(id) => { setValue(id); onChange(id); }} label="Sezioni della pratica" panelId="pratica" />
      <div id="pratica" role="tabpanel" aria-labelledby={pageTabId('pratica', value)}>{value}</div>
    </>
  );
}

describe('PageTabs', () => {
  it('is a tablist over one panel: the chosen tab selected and alone in the Tab order, the panel named by it', () => {
    render(<Page />);
    const list = screen.getByRole('tablist', { name: 'Sezioni della pratica' });
    const tabs = within(list).getAllByRole('tab');
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    for (const tab of tabs) expect(tab).toHaveAttribute('aria-controls', 'pratica');
    expect(screen.getByRole('tabpanel', { name: 'Quadro' })).toHaveTextContent('quadro');
  });

  it('a click chooses a tab; the arrows, Home and End move the choice and the focus, round the ends', () => {
    const onChange = vi.fn();
    render(<Page onChange={onChange} />);
    const list = screen.getByRole('tablist');
    fireEvent.click(screen.getByRole('tab', { name: /^Procedimenti/ }));
    expect(onChange).toHaveBeenLastCalledWith('procedimenti');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('procedimenti');
    fireEvent.keyDown(list, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /^Atti e documenti/ })).toHaveFocus();
    expect(screen.getByRole('tab', { name: /^Atti e documenti/ })).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(list, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Quadro' })).toHaveFocus();
    fireEvent.keyDown(list, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: /^Atti e documenti/ })).toHaveFocus();
    fireEvent.keyDown(list, { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Quadro' })).toHaveFocus();
    fireEvent.keyDown(list, { key: 'End' });
    expect(screen.getByRole('tab', { name: /^Atti e documenti/ })).toHaveFocus();
  });

  it('leaves the browser\'s own keys alone: Alt, Cmd and Ctrl with an arrow change nothing', () => {
    const onChange = vi.fn();
    render(<Page onChange={onChange} />);
    for (const modifier of [{ altKey: true }, { metaKey: true }, { ctrlKey: true }]) fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowRight', ...modifier });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('says a tab\'s count after its words, and marks the one that asks for a look', () => {
    render(<Page />);
    const quiet = screen.getByRole('tab', { name: /^Procedimenti\s*,\s*1$/ }).querySelector('[data-tab-count]')!;
    const hot = screen.getByRole('tab', { name: /^Atti e documenti\s*,\s*3$/ }).querySelector('[data-tab-count]')!;
    expect(quiet.className).toContain('bg-ink-200/60');
    expect(hot.className).toContain('--hl-red-fg');
    expect(screen.getByRole('tab', { name: 'Quadro' }).querySelector('[data-tab-count]')).toBeNull();
  });

  it('an alert with nothing to look at is a quiet zero', () => {
    render(<PageTabs tabs={[{ id: 'a', label: 'Da smistare', count: 0, alert: true }]} value="a" onChange={() => {}} label="Sezioni" panelId="p" />);
    expect(screen.getByRole('tab').querySelector('[data-tab-count]')!.className).toContain('bg-ink-200/60');
  });

  it('draws one rule under the row, which a screen reader does not meet, still under reduced motion', () => {
    render(<Page />);
    const rule = screen.getByRole('tablist').querySelector('[data-page-tabs-rule]')!;
    expect(rule).toHaveAttribute('aria-hidden', 'true');
    expect(rule).toHaveClass('motion-reduce:transition-none');
    // Placed under the chosen tab (jsdom measures nothing: 12 px in, at least 1 px wide).
    expect((rule as HTMLElement).style.transform).toBe('translateX(12px) scaleX(1)');
  });

  it('a tab is 44 px to touch on a phone and 40 from md, and the row scrolls sideways with no bar', () => {
    render(<Page />);
    expect(screen.getByRole('tab', { name: 'Quadro' })).toHaveClass('min-h-11', 'md:min-h-10', 'shrink-0');
    expect(screen.getByRole('tablist')).toHaveClass('overflow-x-auto');
    // The line under the row is its wrapper's border, which the rule under the chosen tab lies over: no shadow by hand.
    expect(screen.getByRole('tablist').parentElement).toHaveClass('border-b');
    expect(screen.getByRole('tablist')).toHaveClass('-mb-px');
  });
});
