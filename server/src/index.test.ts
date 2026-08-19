import { describe, expect, it } from 'vitest';
import { SERVER_READY } from './index.js';

describe('@mut/server placeholder', () => {
  it('importa tipos de @mut/shared correctamente', () => {
    expect(SERVER_READY).toBe(true);
  });
});
