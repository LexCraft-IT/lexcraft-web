import { describe, expect, it } from 'vitest';
import { requestGlossa, takeGlossa } from './pendingGlossa';

const ID = '3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b';

describe('pendingGlossa: the glossa a decision’s address asks for (T212)', () => {
  it('is taken once, by the surface that has it', () => {
    requestGlossa(ID, 1000);
    expect(takeGlossa(() => false, 1000)).toBeNull();
    expect(takeGlossa((id) => id === ID, 1000)).toBe(ID);
    expect(takeGlossa(() => true, 1000)).toBeNull();
  });

  it('is forgotten after a minute, and ignores what is not a glossa’s id', () => {
    requestGlossa(ID, 0);
    expect(takeGlossa(() => true, 60_001)).toBeNull();
    requestGlossa('<script>', 0);
    expect(takeGlossa(() => true, 0)).toBeNull();
    requestGlossa(null, 0);
    expect(takeGlossa(() => true, 0)).toBeNull();
  });
});
