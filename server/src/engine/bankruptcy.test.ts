import { beforeEach, describe, expect, it } from 'vitest';
import { aplicarPagoObligatorio, buscarJugador, contarJugadoresActivos } from './bankruptcy.js';
import { robarYAplicarCarta } from './cartasPrensa.js';
import { forzarRenegociacion } from './renegociacion.js';
import { crearRngSemilla } from './rng.js';
import { pagarFianzaDescendido } from './turnos.js';
import { crearJugadorDePrueba, reiniciarContadorDePrueba } from './testing/fixtures.js';
import { crearEstadoDePrueba, crearJugadorEnPartidaDePrueba } from './testing/estado.js';
import type { EstadoCelda } from '@mut/shared';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

describe('aplicarPagoObligatorio', () => {
  it('presupuesto exactamente en 0 también dispara quiebra (no solo negativo)', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 40 })],
    });
    const jugador = estado.jugadores[0]!;
    const quebro = aplicarPagoObligatorio(estado, jugador, 40);
    expect(quebro).toBe(true);
    expect(jugador.presupuesto).toBe(0);
    expect(jugador.quebrado).toBe(true);
  });

  it('no dispara quiebra si el presupuesto queda positivo', () => {
    const jugador = crearJugadorEnPartidaDePrueba({ presupuesto: 100 });
    const estado = crearEstadoDePrueba({ jugadores: [jugador] });
    expect(aplicarPagoObligatorio(estado, jugador, 40)).toBe(false);
    expect(jugador.quebrado).toBe(false);
  });

  it('sin liquidación parcial: Mi Club queda intacto tras quebrar', () => {
    const jugadorCarta = crearJugadorDePrueba();
    const jugador = crearJugadorEnPartidaDePrueba({
      presupuesto: 10,
      miClub: [
        {
          tipo: 'jugador',
          jugador: jugadorCarta,
          origen: { tipo: 'restoDelMundo' },
          posicionElegida: 'ST',
        },
      ],
    });
    const estado = crearEstadoDePrueba({ jugadores: [jugador] });
    aplicarPagoObligatorio(estado, jugador, 40);
    expect(jugador.quebrado).toBe(true);
    expect(jugador.miClub).toHaveLength(1);
  });
});

describe('contarJugadoresActivos', () => {
  it('cuenta solo los jugadores no quebrados', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', quebrado: true }),
        crearJugadorEnPartidaDePrueba({ id: 'j3' }),
      ],
    });
    expect(contarJugadoresActivos(estado)).toBe(2);
  });
});

describe('buscarJugador', () => {
  it('lanza para un id desconocido', () => {
    const estado = crearEstadoDePrueba();
    expect(() => buscarJugador(estado, 'inexistente')).toThrow();
  });
});

function celdasCon(indice: number, celda: EstadoCelda): EstadoCelda[] {
  return Array.from({ length: 40 }, (_, i) =>
    i === indice ? celda : { ventanaRenegociacion: null },
  );
}

describe('quiebra por cada disparador — sección 3.3', () => {
  it('impuesto: aplicarPagoObligatorio bankrotea al pagar la multa', () => {
    const jugador = crearJugadorEnPartidaDePrueba({ presupuesto: 30 });
    const estado = crearEstadoDePrueba({ jugadores: [jugador] });
    expect(aplicarPagoObligatorio(estado, jugador, 100)).toBe(true); // Multa por Doping
  });

  it('carta 7/10/14: robarYAplicarCarta puede disparar quiebra', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 10 })],
      ordenAsientos: ['j1'],
      mazoPrensa: { mazo: [7], descarte: [] },
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.quebrado).toBe(true);
  });

  it('fianza de Descendido: pagarFianzaDescendido puede disparar quiebra', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 10, enDescendido: true })],
      ordenAsientos: ['j1'],
    });
    pagarFianzaDescendido(estado, 'j1');
    expect(estado.jugadores[0]?.quebrado).toBe(true);
  });

  it('renegociación forzada: el forzador puede quebrar sin recibir la carta', () => {
    const jugadorCarta = crearJugadorDePrueba();
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          posicionTablero: 5,
          miClub: [
            {
              tipo: 'jugador',
              jugador: jugadorCarta,
              origen: { tipo: 'restoDelMundo' },
              posicionElegida: 'ST',
            },
          ],
        }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', posicionTablero: 5, presupuesto: 50 }),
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
    expect(estado.jugadores[1]?.quebrado).toBe(true);
    expect(estado.jugadores[1]?.miClub).toHaveLength(0);
  });
});
