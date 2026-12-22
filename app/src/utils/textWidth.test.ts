import { afterEach, describe, expect, it } from 'vitest';
import { appStore } from '../store/useAppStore';
import { startTextWidth } from './textWidth';

const written = () => document.documentElement.getAttribute('data-text-width');

describe('startTextWidth', () => {
  let stop = () => {};
  afterEach(() => {
    stop();
    appStore.getState().updateSettings({ textWidth: 'full' });
    document.documentElement.removeAttribute('data-text-width');
  });

  it('writes the choice on the root at once, and follows it', () => {
    appStore.getState().updateSettings({ textWidth: 'contained' });
    stop = startTextWidth();
    expect(written()).toBe('contained');
    appStore.getState().updateSettings({ textWidth: 'full' });
    expect(written()).toBe('full');
  });
});
