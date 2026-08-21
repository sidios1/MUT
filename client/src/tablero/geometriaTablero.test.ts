import { describe, expect, it } from 'vitest';
import { posicionGrid } from './geometriaTablero.js';

describe('posicionGrid', () => {
  it('ubica las 4 esquinas en los 4 vértices del grid 11x11', () => {
    expect(posicionGrid(0)).toEqual({ fila: 11, columna: 11 }); // go
    expect(posicionGrid(10)).toEqual({ fila: 11, columna: 1 }); // carcelVisita
    expect(posicionGrid(20)).toEqual({ fila: 1, columna: 1 }); // palcoDelClub
    expect(posicionGrid(30)).toEqual({ fila: 1, columna: 11 }); // irADescendido
  });

  it('recorre el borde derecho (1-9) entre las esquinas 0 y 10', () => {
    expect(posicionGrid(1)).toEqual({ fila: 11, columna: 10 });
    expect(posicionGrid(9)).toEqual({ fila: 11, columna: 2 });
  });

  it('normaliza índices negativos y fuera de rango', () => {
    expect(posicionGrid(40)).toEqual(posicionGrid(0));
    expect(posicionGrid(-1)).toEqual(posicionGrid(39));
  });
});
