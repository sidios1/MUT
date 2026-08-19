import { LIGA_ID } from '@mut/shared';
import { describe, expect, it } from 'vitest';
import {
  CELDAS,
  celdaEn,
  celdasDeLiga,
  esCeldaMasCaraDeLiga,
  MULTA_APUESTAS,
  MULTA_DOPING,
} from './board.js';

describe('CELDAS', () => {
  it('tiene exactamente 40 celdas', () => {
    expect(CELDAS).toHaveLength(40);
  });

  it('tiene 22 celdas de liga en total', () => {
    expect(CELDAS.filter((c) => c.tipo === 'liga')).toHaveLength(22);
  });

  it('tiene 4 celdas de Resto del Mundo a $100M cada una', () => {
    const celdas = CELDAS.filter((c) => c.tipo === 'restoDelMundo');
    expect(celdas).toHaveLength(4);
    for (const c of celdas) expect(c.precio).toBe(100);
  });

  it('tiene 2 celdas de Técnicos a $20M cada una', () => {
    const celdas = CELDAS.filter((c) => c.tipo === 'tecnicos');
    expect(celdas).toHaveLength(2);
    for (const c of celdas) expect(c.precio).toBe(20);
  });

  it('tiene 3 celdas de Prensa Deportiva y 3 de Pausa de Hidratación', () => {
    expect(CELDAS.filter((c) => c.tipo === 'prensaDeportiva')).toHaveLength(3);
    expect(CELDAS.filter((c) => c.tipo === 'pausaDeHidratacion')).toHaveLength(3);
  });

  it('tiene las 4 esquinas correctas', () => {
    expect(CELDAS[0]?.tipo).toBe('go');
    expect(CELDAS[10]?.tipo).toBe('carcelVisita');
    expect(CELDAS[20]?.tipo).toBe('palcoDelClub');
    expect(CELDAS[30]?.tipo).toBe('irADescendido');
  });

  it('tiene las 2 celdas de impuesto con las multas correctas', () => {
    const impuestos = CELDAS.filter((c) => c.tipo === 'impuesto');
    expect(impuestos).toHaveLength(2);
    const precios = impuestos.map((c) => c.precio).sort((a, b) => (a ?? 0) - (b ?? 0));
    expect(precios).toEqual([MULTA_APUESTAS, MULTA_DOPING]);
  });

  it('cada liga tiene la cantidad y precios de sobre exactos de la sección 3.1', () => {
    const tabla: [number, number[]][] = [
      [LIGA_ID.MLS, [10, 20]],
      [LIGA_ID.ARABIA_SAUDITA, [30, 30, 45]],
      [LIGA_ID.LIGA_PORTUGAL, [55, 55, 65]],
      [LIGA_ID.LIGUE_1, [75, 75, 90]],
      [LIGA_ID.BUNDESLIGA, [100, 100, 110]],
      [LIGA_ID.SERIE_A, [120, 120, 135]],
      [LIGA_ID.LA_LIGA, [145, 145, 155]],
      [LIGA_ID.PREMIER_LEAGUE, [170, 200]],
    ];
    for (const [ligaId, precios] of tabla) {
      const celdas = celdasDeLiga(ligaId);
      expect(celdas.map((c) => c.precio).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual(
        [...precios].sort((a, b) => a - b),
      );
    }
  });
});

describe('esCeldaMasCaraDeLiga', () => {
  it('identifica la celda más cara de cada liga', () => {
    for (const ligaId of Object.values(LIGA_ID)) {
      if (ligaId === LIGA_ID.ICONS) continue;
      const celdas = celdasDeLiga(ligaId);
      const maxPrecio = Math.max(...celdas.map((c) => c.precio ?? 0));
      const masCaras = celdas.filter((c) => esCeldaMasCaraDeLiga(c.indice));
      expect(masCaras).toHaveLength(1);
      expect(masCaras[0]?.precio).toBe(maxPrecio);
    }
  });

  it('no marca celdas que no son de liga', () => {
    expect(esCeldaMasCaraDeLiga(0)).toBe(false);
    expect(esCeldaMasCaraDeLiga(5)).toBe(false);
  });
});

describe('celdaEn', () => {
  it('devuelve la celda en el índice dado', () => {
    expect(celdaEn(0).tipo).toBe('go');
    expect(celdaEn(39).tipo).toBe('liga');
  });
});
