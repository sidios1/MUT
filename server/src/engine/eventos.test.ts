import { beforeEach, describe, expect, it } from 'vitest';
import { comprarSobre } from './compras.js';
import { forzarRenegociacion } from './renegociacion.js';
import { crearRngSemilla } from './rng.js';
import { declinarYSubastar, ofertarSubasta, pasarSubasta } from './subastas.js';
import { pagarFianzaDescendido, resolverEfectoDeCelda, tirarDados } from './turnos.js';
import { robarYAplicarCarta } from './cartasPrensa.js';
import { crearJugadorDePrueba, reiniciarContadorDePrueba } from './testing/fixtures.js';
import { crearEstadoDePrueba, crearJugadorEnPartidaDePrueba } from './testing/estado.js';
import type { EstadoCelda } from '@mut/shared';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

function celdasCon(indice: number, celda: EstadoCelda): EstadoCelda[] {
  return Array.from({ length: 40 }, (_, i) =>
    i === indice ? celda : { ventanaRenegociacion: null },
  );
}

describe('evento "tirada"', () => {
  it('tirarDados siempre registra la tirada, incluso en ronda 1', () => {
    const estado = crearEstadoDePrueba({ rondaActual: 1 });
    tirarDados(estado, 'j1', crearRngSemilla(1));
    const evento = estado.eventos[0];
    expect(evento?.tipo).toBe('tirada');
    if (evento?.tipo !== 'tirada') throw new Error('esperaba evento tirada');
    expect(evento.jugadorId).toBe('j1');
    expect(evento.dado1).toBeGreaterThanOrEqual(1);
    expect(evento.dado1).toBeLessThanOrEqual(6);
    expect(evento.dado2).toBeGreaterThanOrEqual(1);
    expect(evento.dado2).toBeLessThanOrEqual(6);
  });
});

describe('evento "pago" — impuesto', () => {
  it('aterrizar en impuesto registra un pago negativo', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 4, presupuesto: 1000 }),
      ],
      ordenAsientos: ['j1'],
    });
    resolverEfectoDeCelda(estado, 'j1', 4, crearRngSemilla(1));
    expect(estado.eventos).toEqual([
      { tipo: 'pago', jugadorId: 'j1', monto: -100, concepto: 'impuesto' },
    ]);
  });

  it('si el impuesto deja el presupuesto en 0 o menos, "quiebra" sale antes que "pago"', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 4, presupuesto: 50 })],
      ordenAsientos: ['j1'],
    });
    resolverEfectoDeCelda(estado, 'j1', 4, crearRngSemilla(1));
    expect(estado.eventos).toEqual([
      { tipo: 'quiebra', jugadorId: 'j1' },
      { tipo: 'pago', jugadorId: 'j1', monto: -100, concepto: 'impuesto' },
    ]);
  });
});

describe('evento "pago" — palco del club', () => {
  it('con pozo acumulado registra un pago positivo', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 20 })],
      ordenAsientos: ['j1'],
      palcoDelClub: 150,
    });
    resolverEfectoDeCelda(estado, 'j1', 20, crearRngSemilla(1));
    expect(estado.eventos).toEqual([
      { tipo: 'pago', jugadorId: 'j1', monto: 150, concepto: 'palco' },
    ]);
  });

  it('con el palco vacío no registra ningún evento', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 20 })],
      ordenAsientos: ['j1'],
      palcoDelClub: 0,
    });
    resolverEfectoDeCelda(estado, 'j1', 20, crearRngSemilla(1));
    expect(estado.eventos).toEqual([]);
  });
});

describe('evento "pago" — paso por Go', () => {
  it('dar la vuelta al tablero registra un pago positivo concepto pasoPorGo', () => {
    const estado = crearEstadoDePrueba({
      rondaActual: 2,
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 38 })],
      ordenAsientos: ['j1'],
    });
    // Con posicionTablero=38, cualquier tirada de 2 a 12 cruza o cae en el índice 0.
    tirarDados(estado, 'j1', crearRngSemilla(1));
    const pago = estado.eventos.find((e) => e.tipo === 'pago' && e.concepto === 'pasoPorGo');
    expect(pago).toEqual({ tipo: 'pago', jugadorId: 'j1', monto: 100, concepto: 'pasoPorGo' });
  });
});

describe('evento "entroADescendido"', () => {
  it('caer en "Ir a Descendido" registra motivo "celda"', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 30 })],
      ordenAsientos: ['j1'],
    });
    resolverEfectoDeCelda(estado, 'j1', 30, crearRngSemilla(1));
    expect(estado.eventos).toEqual([
      { tipo: 'entroADescendido', jugadorId: 'j1', motivo: 'celda' },
    ]);
  });

  it('3 dobles seguidos registran motivo "dobles"', () => {
    let semilla = 1;
    let logrado = false;
    for (; semilla < 200; semilla++) {
      const prueba = crearEstadoDePrueba({ rondaActual: 2 });
      prueba.dobleConsecutivos = 2;
      tirarDados(prueba, 'j1', crearRngSemilla(semilla));
      if (prueba.jugadores[0]?.enDescendido) {
        logrado = true;
        break;
      }
    }
    expect(logrado).toBe(true);

    const estado = crearEstadoDePrueba({ rondaActual: 2 });
    estado.dobleConsecutivos = 2;
    tirarDados(estado, 'j1', crearRngSemilla(semilla));
    expect(estado.eventos).toContainEqual({
      tipo: 'entroADescendido',
      jugadorId: 'j1',
      motivo: 'dobles',
    });
  });

  it('la carta 5 ("Descendiste") registra motivo "carta"', () => {
    const estado = crearEstadoDePrueba({
      mazoPrensa: { mazo: [5], descarte: [] },
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.eventos).toContainEqual({
      tipo: 'entroADescendido',
      jugadorId: 'j1',
      motivo: 'carta',
    });
  });
});

describe('evento "cartaPrensa"', () => {
  it('robar una carta registra su número, sin importar cuál sea', () => {
    const estado = crearEstadoDePrueba({ mazoPrensa: { mazo: [9], descarte: [] } });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.eventos[0]).toEqual({ tipo: 'cartaPrensa', jugadorId: 'j1', carta: 9 });
  });
});

describe('evento "compra"', () => {
  it('comprarSobre registra celda y precio pagado', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 1, presupuesto: 1000 }),
      ],
      ordenAsientos: ['j1'],
      faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 1 },
    });
    comprarSobre(estado, 'j1', crearRngSemilla(1));
    expect(estado.eventos).toContainEqual({
      tipo: 'compra',
      jugadorId: 'j1',
      celdaIndex: 1,
      precio: 10,
    });
  });
});

describe('evento "subasta"', () => {
  it('con ganador registra celda/ganador/monto de la oferta', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 1, presupuesto: 1000 }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', presupuesto: 1000 }),
      ],
      ordenAsientos: ['j1', 'j2'],
      faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 1 },
    });
    declinarYSubastar(estado, 'j1');
    const rng = crearRngSemilla(1);
    ofertarSubasta(estado, 'j2', 10, rng);
    pasarSubasta(estado, 'j1', rng);
    expect(estado.eventos).toContainEqual({
      tipo: 'subasta',
      celdaIndex: 1,
      ganadorId: 'j2',
      monto: 10,
    });
  });

  it('sin ninguna oferta, registra al que declinó pagando precio de lista', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 1, presupuesto: 1000 }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', presupuesto: 1000 }),
      ],
      ordenAsientos: ['j1', 'j2'],
      faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 1 },
    });
    declinarYSubastar(estado, 'j1');
    const rng = crearRngSemilla(1);
    pasarSubasta(estado, 'j2', rng);
    pasarSubasta(estado, 'j1', rng);
    expect(estado.eventos).toContainEqual({
      tipo: 'subasta',
      celdaIndex: 1,
      ganadorId: 'j1',
      monto: 10,
    });
  });
});

describe('evento "pago" — renegociación forzada', () => {
  it('registra el pago negativo del 200% compuesto', () => {
    const jugadorCarta = crearJugadorDePrueba();
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          miClub: [
            {
              tipo: 'jugador',
              jugador: jugadorCarta,
              origen: { tipo: 'restoDelMundo' },
              posicionElegida: 'ST',
            },
          ],
        }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', posicionTablero: 5, presupuesto: 1000 }),
      ],
      ordenAsientos: ['j1', 'j2'],
      celdas: celdasCon(5, {
        ventanaRenegociacion: {
          compradorId: 'j1',
          precioUltimoPagado: 100,
          entrada: { tipo: 'jugador', jugadorId: jugadorCarta.id },
        },
      }),
    });
    forzarRenegociacion(estado, 'j2', 5);
    expect(estado.eventos).toContainEqual({
      tipo: 'pago',
      jugadorId: 'j2',
      monto: -200,
      concepto: 'renegociacion',
    });
  });
});

describe('evento "pago" — fianza de Descendido', () => {
  it('pagarFianzaDescendido registra un pago negativo concepto multaDescendido', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 1000, enDescendido: true }),
      ],
      ordenAsientos: ['j1'],
    });
    pagarFianzaDescendido(estado, 'j1');
    expect(estado.eventos).toEqual([
      { tipo: 'pago', jugadorId: 'j1', monto: -25, concepto: 'multaDescendido' },
    ]);
  });
});
