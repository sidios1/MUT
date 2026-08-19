import { LIGA_ID } from '@mut/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { declinarYSubastar, ofertarSubasta, pasarSubasta } from './subastas.js';
import { crearRngSemilla } from './rng.js';
import { reiniciarContadorDePrueba } from './testing/fixtures.js';
import { crearEstadoDePrueba, crearJugadorEnPartidaDePrueba } from './testing/estado.js';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

function estadoConTresJugadores() {
  return crearEstadoDePrueba({
    jugadores: [
      crearJugadorEnPartidaDePrueba({ id: 'j1' }),
      crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      crearJugadorEnPartidaDePrueba({ id: 'j3' }),
    ],
    ordenAsientos: ['j1', 'j2', 'j3'],
    faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 1 }, // MLS, $10M
  });
}

describe('declinarYSubastar', () => {
  it('abre la subasta con todos los jugadores activos, incluido el que declinó', () => {
    const estado = estadoConTresJugadores();
    const error = declinarYSubastar(estado, 'j1');
    expect(error).toBeNull();
    expect(estado.faseTurno).toEqual({ tipo: 'subastaEnCurso' });
    expect(estado.faseSubasta?.ordenParticipantes.sort()).toEqual(['j1', 'j2', 'j3']);
    expect(estado.faseSubasta?.precioListaOriginal).toBe(10);
  });
});

describe('subasta — nadie puja', () => {
  it('el que declinó queda obligado a comprar al precio de lista', () => {
    const estado = estadoConTresJugadores();
    declinarYSubastar(estado, 'j1');
    const rng = crearRngSemilla(1);

    // Todos pasan, incluido el decliner, sin ofertar nunca.
    const orden = estado.faseSubasta!.ordenParticipantes;
    for (const id of orden) {
      pasarSubasta(estado, id, rng);
    }

    expect(estado.faseSubasta).toBeNull();
    const j1 = estado.jugadores.find((j) => j.id === 'j1')!;
    expect(j1.presupuesto).toBe(990); // pagó los $10M de precio de lista
    expect(estado.celdas[1]?.ventanaRenegociacion).toBeNull(); // subasta nunca abre ventana
  });
});

describe('subasta — con pujas', () => {
  it('resuelve al mejor postor cuando el resto pasa, sin abrir ventana de renegociación', () => {
    const estado = estadoConTresJugadores();
    declinarYSubastar(estado, 'j1');
    const rng = crearRngSemilla(1);
    const orden = estado.faseSubasta!.ordenParticipantes;

    // orden[0] oferta 10, orden[1] oferta 20, orden[2] pasa, orden[0] pasa -> gana orden[1] con 20.
    ofertarSubasta(estado, orden[0]!, 10, rng);
    ofertarSubasta(estado, orden[1]!, 20, rng);
    pasarSubasta(estado, orden[2]!, rng);
    pasarSubasta(estado, orden[0]!, rng);

    expect(estado.faseSubasta).toBeNull();
    const ganador = estado.jugadores.find((j) => j.id === orden[1])!;
    expect(ganador.presupuesto).toBe(980);
    expect(estado.celdas[1]?.ventanaRenegociacion).toBeNull();
    expect(estado.faseTurno).toEqual({
      tipo: 'esperandoEleccionPosicion',
      celdaIndex: 1,
      ligaId: LIGA_ID.MLS,
      sobresPendientes: 1,
      abreVentana: false,
    });
  });

  it('rechaza una oferta por debajo del mínimo o fuera de turno', () => {
    const estado = estadoConTresJugadores();
    declinarYSubastar(estado, 'j1');
    const rng = crearRngSemilla(1);
    const orden = estado.faseSubasta!.ordenParticipantes;

    expect(ofertarSubasta(estado, orden[0]!, 5, rng)).not.toBeNull(); // menor al mínimo $10M
    expect(ofertarSubasta(estado, orden[1]!, 10, rng)).not.toBeNull(); // no es su turno
  });

  it('rechaza una oferta que el jugador no puede pagar', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 5 }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
      ordenAsientos: ['j1', 'j2'],
      turnoActualIndex: 1,
      faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 1 },
    });
    declinarYSubastar(estado, 'j2');
    const rng = crearRngSemilla(1);
    const orden = estado.faseSubasta!.ordenParticipantes;
    expect(orden[0]).toBe('j1');
    expect(ofertarSubasta(estado, 'j1', 10, rng)).not.toBeNull();
  });
});
