import { describe, expect, it } from 'vitest';
import { cargarCatalogoDesdeDisco } from './catalogo.js';

describe('cargarCatalogoDesdeDisco', () => {
  it('lee jugadores y técnicos reales desde /datos', () => {
    const catalogo = cargarCatalogoDesdeDisco();
    expect(catalogo.jugadores.length).toBeGreaterThan(0);
    expect(catalogo.tecnicos.length).toBeGreaterThan(0);
  });

  it('cachea el resultado (misma referencia en la segunda llamada)', () => {
    const primero = cargarCatalogoDesdeDisco();
    const segundo = cargarCatalogoDesdeDisco();
    expect(segundo).toBe(primero);
  });
});
