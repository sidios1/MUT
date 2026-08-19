import { describe, expect, it } from 'vitest';
import { crearRngSemilla, indiceUniforme, tirarDado } from './rng.js';

describe('crearRngSemilla', () => {
  it('es determinístico: misma semilla produce la misma secuencia', () => {
    const a = crearRngSemilla(42);
    const b = crearRngSemilla(42);
    const secuenciaA = Array.from({ length: 20 }, () => a());
    const secuenciaB = Array.from({ length: 20 }, () => b());
    expect(secuenciaA).toEqual(secuenciaB);
  });

  it('semillas distintas producen secuencias distintas', () => {
    const a = crearRngSemilla(1);
    const b = crearRngSemilla(2);
    expect(a()).not.toBe(b());
  });

  it('siempre devuelve valores en [0, 1)', () => {
    const rng = crearRngSemilla(7);
    for (let i = 0; i < 1000; i++) {
      const valor = rng();
      expect(valor).toBeGreaterThanOrEqual(0);
      expect(valor).toBeLessThan(1);
    }
  });
});

describe('tirarDado', () => {
  it('devuelve valores entre 1 y 6 con un dado estándar', () => {
    const rng = crearRngSemilla(123);
    for (let i = 0; i < 500; i++) {
      const valor = tirarDado(rng);
      expect(valor).toBeGreaterThanOrEqual(1);
      expect(valor).toBeLessThanOrEqual(6);
      expect(Number.isInteger(valor)).toBe(true);
    }
  });
});

describe('indiceUniforme', () => {
  it('devuelve un índice válido dentro del array', () => {
    const rng = crearRngSemilla(99);
    for (let i = 0; i < 500; i++) {
      const indice = indiceUniforme(rng, 5);
      expect(indice).toBeGreaterThanOrEqual(0);
      expect(indice).toBeLessThan(5);
    }
  });
});
