import { afterEach, describe, expect, it } from 'vitest';
import { detenerServidorEmbebido, iniciarServidorEmbebido } from './servidor-embebido.js';

// Puerto pseudo-aleatorio derivado del pid para minimizar colisiones si
// corren varios workers de vitest en paralelo.
const puerto = 20000 + (process.pid % 10000);

describe('servidor-embebido', () => {
  afterEach(async () => {
    await detenerServidorEmbebido();
  });

  it('arranca, rechaza un segundo arranque en el mismo proceso y libera el puerto al parar', async () => {
    const primero = await iniciarServidorEmbebido(puerto);
    expect(primero).toEqual({ ok: true });

    const segundo = await iniciarServidorEmbebido(puerto);
    expect(segundo.ok).toBe(false);

    await detenerServidorEmbebido();

    const tercero = await iniciarServidorEmbebido(puerto);
    expect(tercero).toEqual({ ok: true });
  });
});
