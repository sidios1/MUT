import { describe, expect, it } from 'vitest';
import type { EventoLog } from '@mut/shared';
import { formatoEvento } from './formatoEventos.js';
import { TEXTO_CARTA_PRENSA } from '../tablero/textoCartaPrensa.js';

const ctx = { nombrePorJugador: { j1: 'Ana', j2: 'Beto' } };

describe('formatoEvento', () => {
  it('tirada sin dobles', () => {
    expect(formatoEvento({ tipo: 'tirada', jugadorId: 'j1', dado1: 2, dado2: 5 }, ctx)).toBe(
      'Ana tiró 2-5',
    );
  });

  it('tirada con dobles', () => {
    expect(formatoEvento({ tipo: 'tirada', jugadorId: 'j1', dado1: 4, dado2: 4 }, ctx)).toBe(
      'Ana tiró 4-4 — ¡Dobles!',
    );
  });

  it('pago positivo', () => {
    const texto = formatoEvento(
      { tipo: 'pago', jugadorId: 'j1', monto: 50, concepto: 'cartaPrensa' },
      ctx,
    );
    expect(texto).toContain('Ana');
    expect(texto).toContain('+$50M');
  });

  it('pago negativo', () => {
    const texto = formatoEvento(
      { tipo: 'pago', jugadorId: 'j2', monto: -40, concepto: 'impuesto' },
      ctx,
    );
    expect(texto).toContain('Beto');
    expect(texto).toContain('-$40M');
    expect(texto).toContain('impuesto');
  });

  it('compra', () => {
    const texto = formatoEvento(
      { tipo: 'compra', jugadorId: 'j1', celdaIndex: 1, precio: 10 },
      ctx,
    );
    expect(texto).toContain('Ana');
    expect(texto).toContain('$10M');
  });

  it('subasta', () => {
    const texto = formatoEvento(
      { tipo: 'subasta', celdaIndex: 1, ganadorId: 'j2', monto: 30 },
      ctx,
    );
    expect(texto).toContain('Beto');
    expect(texto).toContain('$30M');
  });

  it('entroADescendido, uno por motivo', () => {
    for (const motivo of ['celda', 'dobles', 'carta'] as const) {
      const texto = formatoEvento({ tipo: 'entroADescendido', jugadorId: 'j1', motivo }, ctx);
      expect(texto).toContain('Ana');
      expect(texto).toContain('Descendido');
    }
  });

  it('quiebra', () => {
    expect(formatoEvento({ tipo: 'quiebra', jugadorId: 'j2' }, ctx)).toBe('Beto quebró');
  });

  it('cartaPrensa: los 16 números tienen texto y aparecen en el resultado', () => {
    for (let carta = 1; carta <= 16; carta++) {
      const evento: EventoLog = { tipo: 'cartaPrensa', jugadorId: 'j1', carta };
      const texto = formatoEvento(evento, ctx);
      expect(texto).toContain(TEXTO_CARTA_PRENSA[carta]);
    }
  });

  it('categoriaResuelta', () => {
    const texto = formatoEvento({ tipo: 'categoriaResuelta', slot: 'DC', ganadorId: 'j1' }, ctx);
    expect(texto).toContain('Ana');
    expect(texto).toContain('DC');
  });

  it('resultadoFinal', () => {
    const texto = formatoEvento({ tipo: 'resultadoFinal', ganadorId: 'j2' }, ctx);
    expect(texto).toContain('Beto');
  });

  it('intercambio: incluye dinero y cantidad de cartas de ambos lados', () => {
    const texto = formatoEvento(
      {
        tipo: 'intercambio',
        deId: 'j1',
        paraId: 'j2',
        dineroDeId: 100,
        dineroParaId: 0,
        entradasDeId: 0,
        entradasParaId: 2,
      },
      ctx,
    );
    expect(texto).toContain('Ana');
    expect(texto).toContain('Beto');
    expect(texto).toContain('$100M');
    expect(texto).toContain('2 carta(s)');
  });

  it('intercambio: "nada" cuando un lado no entrega dinero ni cartas', () => {
    const texto = formatoEvento(
      {
        tipo: 'intercambio',
        deId: 'j1',
        paraId: 'j2',
        dineroDeId: 0,
        dineroParaId: 0,
        entradasDeId: 1,
        entradasParaId: 0,
      },
      ctx,
    );
    expect(texto).toContain('a cambio de nada');
  });
});
