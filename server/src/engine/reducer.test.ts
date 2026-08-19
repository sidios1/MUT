import { LIGA_ID } from '@mut/shared';
import type { Accion, GameState } from '@mut/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { reducirEstado } from './reducer.js';
import { crearEstadoInicial, SOBRES_INICIALES_POR_JUGADOR } from './preparacion.js';
import { crearRngSemilla } from './rng.js';
import {
  crearJugadorDePrueba,
  crearPoolLigaDePrueba,
  crearTecnicoDePrueba,
  reiniciarContadorDePrueba,
} from './testing/fixtures.js';
import { crearEstadoDePrueba, crearJugadorEnPartidaDePrueba } from './testing/estado.js';
import type { EstadoCelda } from '@mut/shared';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

describe('reducirEstado — validación', () => {
  it('rechaza una acción fuera de turno', () => {
    const estado = crearEstadoDePrueba();
    const resultado = reducirEstado(
      estado,
      { tipo: 'tirarDados', jugadorId: 'j2' },
      crearRngSemilla(1),
    );
    expect(resultado.error).not.toBeNull();
    expect(resultado.estado).toBe(estado); // se devuelve la referencia original sin cambios
  });

  it('rechaza una acción que no corresponde a la faseTurno actual', () => {
    const estado = crearEstadoDePrueba({ faseTurno: { tipo: 'esperandoTirada' } });
    const resultado = reducirEstado(
      estado,
      { tipo: 'comprarSobre', jugadorId: 'j1' },
      crearRngSemilla(1),
    );
    expect(resultado.error).not.toBeNull();
  });

  it('no muta el estado recibido', () => {
    const estado = crearEstadoDePrueba({ rondaActual: 2 });
    const presupuestoAntes = estado.jugadores[0]!.presupuesto;
    const posicionAntes = estado.jugadores[0]!.posicionTablero;

    const resultado = reducirEstado(
      estado,
      { tipo: 'tirarDados', jugadorId: 'j1' },
      crearRngSemilla(1),
    );

    expect(estado.jugadores[0]!.presupuesto).toBe(presupuestoAntes);
    expect(estado.jugadores[0]!.posicionTablero).toBe(posicionAntes);
    expect(resultado.estado).not.toBe(estado);
  });

  it('rechaza cualquier acción una vez finalizada la partida', () => {
    const estado = crearEstadoDePrueba({ faseGlobal: 'finalizado' });
    const resultado = reducirEstado(
      estado,
      { tipo: 'tirarDados', jugadorId: 'j1' },
      crearRngSemilla(1),
    );
    expect(resultado.error).not.toBeNull();
  });

  it('rechaza tirarDados durante la fase de preparación', () => {
    const estado = crearEstadoInicial(
      [],
      [],
      ['Ana', 'Beto'],
      { totalRondas: 5 },
      crearRngSemilla(1),
    );
    const resultado = reducirEstado(
      estado,
      { tipo: 'tirarDados', jugadorId: 'j1' },
      crearRngSemilla(1),
    );
    expect(resultado.error).not.toBeNull();
  });
});

function celdasCon(indice: number, celda: EstadoCelda): EstadoCelda[] {
  return Array.from({ length: 40 }, (_, i) =>
    i === indice ? celda : { ventanaRenegociacion: null },
  );
}

describe('reducirEstado — subasta completa', () => {
  it('nadie puja: el que declinó queda obligado a comprar al precio de lista', () => {
    let estado: GameState = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
      ordenAsientos: ['j1', 'j2'],
      faseTurno: { tipo: 'esperandoDecisionCompra', celdaIndex: 1 }, // MLS, $10M
    });
    const rng = crearRngSemilla(1);

    const r1 = reducirEstado(estado, { tipo: 'declinarYSubastar', jugadorId: 'j1' }, rng);
    expect(r1.error).toBeNull();
    estado = r1.estado;

    const orden = estado.faseSubasta!.ordenParticipantes;
    for (const id of orden) {
      const r = reducirEstado(estado, { tipo: 'pasarSubasta', jugadorId: id }, rng);
      expect(r.error).toBeNull();
      estado = r.estado;
    }

    expect(estado.faseSubasta).toBeNull();
    const j1 = estado.jugadores.find((j) => j.id === 'j1')!;
    expect(j1.presupuesto).toBe(990);
  });
});

describe('reducirEstado — renegociación forzada completa', () => {
  it('cobra 200% y transfiere la carta al forzador', () => {
    const jugadorCarta = crearJugadorDePrueba();
    const estado: GameState = crearEstadoDePrueba({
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
        crearJugadorEnPartidaDePrueba({ id: 'j2', posicionTablero: 5 }),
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

    const resultado = reducirEstado(
      estado,
      { tipo: 'forzarRenegociacion', jugadorId: 'j2', celdaIndex: 5 },
      crearRngSemilla(1),
    );
    expect(resultado.error).toBeNull();
    const j2 = resultado.estado.jugadores.find((j) => j.id === 'j2')!;
    expect(j2.presupuesto).toBe(800);
    expect(j2.miClub).toHaveLength(1);
  });
});

describe('reducirEstado — partida de humo', () => {
  it('preparación completa, varias vueltas de tablero, y fin de partida al agotar totalRondas, sin excepciones', () => {
    const jugadoresCatalogo = [
      ...crearPoolLigaDePrueba(
        LIGA_ID.MLS,
        ['GK', 'RB', 'CB', 'LB', 'CM', 'CAM', 'RW', 'ST', 'LW'],
        3,
      ),
      ...crearPoolLigaDePrueba(
        LIGA_ID.ARABIA_SAUDITA,
        ['GK', 'RB', 'CB', 'LB', 'CM', 'CAM', 'RW', 'ST', 'LW'],
        3,
      ),
      ...crearPoolLigaDePrueba(LIGA_ID.ICONS, ['ST'], 5),
    ];
    const tecnicosCatalogo = Array.from({ length: 5 }, () => crearTecnicoDePrueba());

    let estado: GameState = crearEstadoInicial(
      jugadoresCatalogo,
      tecnicosCatalogo,
      ['Ana', 'Beto'],
      { totalRondas: 3 },
      crearRngSemilla(1),
    );
    const rng = crearRngSemilla(42);

    // Fase de preparación: 6 sobres gratis por jugador.
    for (const jugadorId of ['j1', 'j2']) {
      for (let i = 0; i < SOBRES_INICIALES_POR_JUGADOR; i++) {
        const r = reducirEstado(
          estado,
          { tipo: 'abrirSobreInicial', jugadorId, ligaId: LIGA_ID.MLS, posicion: 'ST' },
          rng,
        );
        expect(r.error).toBeNull();
        estado = r.estado;
      }
    }
    expect(estado.faseGlobal).toBe('tablero');

    let iteraciones = 0;
    const MAX_ITERACIONES = 2000;
    while (estado.faseGlobal !== 'finalizado' && iteraciones < MAX_ITERACIONES) {
      iteraciones++;
      const accion = elegirAccionAutomatica(estado);
      const resultado = reducirEstado(estado, accion, rng);
      expect(resultado.error).toBeNull();
      estado = resultado.estado;
    }

    expect(estado.faseGlobal).toBe('finalizado');
    expect(iteraciones).toBeLessThan(MAX_ITERACIONES);
  });
});

/** Conductor determinístico simple: siempre la opción más "conservadora" disponible, para ejercitar el reducer de punta a punta sin trabarse. */
function elegirAccionAutomatica(estado: GameState): Accion {
  const jugadorId = estado.ordenAsientos[estado.turnoActualIndex]!;

  switch (estado.faseTurno.tipo) {
    case 'esperandoTirada': {
      const jugador = estado.jugadores.find((j) => j.id === jugadorId)!;
      if (jugador.enDescendido) {
        return { tipo: 'pagarFianzaDescendido', jugadorId };
      }
      return { tipo: 'tirarDados', jugadorId };
    }
    case 'esperandoDecisionCompra':
      return { tipo: 'comprarSobre', jugadorId };
    case 'esperandoEleccionPosicion':
      return { tipo: 'elegirPosicionSobre', jugadorId, posicion: 'ST' };
    case 'subastaEnCurso': {
      const subasta = estado.faseSubasta!;
      const turnoActual = subasta.ordenParticipantes[subasta.indiceTurnoActual]!;
      return { tipo: 'pasarSubasta', jugadorId: turnoActual };
    }
    case 'esperandoEleccionCarta':
      return { tipo: 'declinarEleccionCarta', jugadorId };
  }
}
