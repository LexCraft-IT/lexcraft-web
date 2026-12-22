import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { ListSuggestions } from './ListSuggestions';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import { LIST_DEFAULTS } from './listDefaults';

let api: ReturnType<typeof fakeWorkApi>;
afterEach(() => api.restore());
const options = (container: HTMLElement) => [...container.querySelectorAll('datalist option')].map((o) => o.getAttribute('value'));

describe('ListSuggestions (memo of 12 December, point 10)', () => {
  it('suggests the common types of proceeding while the firm\'s list is empty', async () => {
    api = fakeWorkApi({ 'GET /work/lists/proceeding_types': { data: { items: [] } } });
    const { container } = render(<ListSuggestions id="t" list="proceeding_types" />);
    await waitFor(() => expect(options(container)).toEqual([...(LIST_DEFAULTS.proceeding_types ?? [])]));
    expect(options(container)).toContain('Opposizione a decreto ingiuntivo');
  });

  it('suggests the firm\'s own list once it has values, and nothing else', async () => {
    api = fakeWorkApi({ 'GET /work/lists/proceeding_types': { data: { items: [{ id: 'a', version: 1, list: 'proceeding_types', value: 'Giudizio ordinario', position: 0, extra: {} }] } } });
    const { container } = render(<ListSuggestions id="t" list="proceeding_types" />);
    await waitFor(() => expect(options(container)).toEqual(['Giudizio ordinario']));
  });

  it('a list with no common values stays empty while the firm has none', async () => {
    api = fakeWorkApi({ 'GET /work/lists/courts': { data: { items: [] } } });
    const { container } = render(<ListSuggestions id="t" list="courts" />);
    // Read: the types' common values would show for the same answer, the courts' have none.
    await waitFor(() => expect(api.work()).toContain('GET /work/lists/courts'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(options(container)).toEqual([]);
  });

  it('a failed read suggests nothing, never the common values in place of the firm\'s', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    api = fakeWorkApi({ 'GET /work/lists/proceeding_types': { status: 500, data: { detail: 'no' } } });
    const { container } = render(<ListSuggestions id="t" list="proceeding_types" />);
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(options(container)).toEqual([]);
    warn.mockRestore();
  });
});
