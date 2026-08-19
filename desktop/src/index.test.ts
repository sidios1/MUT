import { describe, expect, it } from 'vitest';
import { DESKTOP_READY } from './index.js';

describe('@mut/desktop placeholder', () => {
  it('importa tipos de @mut/shared correctamente', () => {
    expect(DESKTOP_READY).toBe(true);
  });
});
