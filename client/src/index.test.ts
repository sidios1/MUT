import { describe, expect, it } from 'vitest';
import { CLIENT_READY } from './index.js';

describe('@mut/client placeholder', () => {
  it('importa tipos de @mut/shared correctamente', () => {
    expect(CLIENT_READY).toBe(true);
  });
});
