import { LIGA_ID } from '@mut/shared';
import type { Accion, GameState } from '@mut/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { reducirEstado } from './reducer.js';
import { crearEstadoInicial, SOBRES_INICIALES_POR_JUGADOR } from './preparacion.js';
import { crearRngSemilla } from './rng.js';
import {
  crearClubDePrueba,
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

  it('rechaza tirarDados recién arrancada la partida (fase de selección de club)', () => {
    const estado = crearEstadoInicial(
      [],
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

  it.each([
    ['elegirClub', { tipo: 'elegirClub', jugadorId: 'j1', clubId: 1 }],
    [
      'asignarSlotArmado',
      { tipo: 'asignarSlotArmado', jugadorId: 'j1', slot: 'DC', entrada: null },
    ],
    ['marcarListoArmado', { tipo: 'marcarListoArmado', jugadorId: 'j1' }],
    ['votarCategoria', { tipo: 'votarCategoria', jugadorId: 'j1', slot: 'DC', candidatoId: 'j1' }],
    ['votarDesempateFinal', { tipo: 'votarDesempateFinal', jugadorId: 'j1', candidatoId: 'j1' }],
  ] as const)('rechaza %s fuera de su fase (gate por FASE_REQUERIDA)', (_nombre, accion) => {
    const estado = crearEstadoDePrueba(); // faseGlobal: 'tablero'
    const resultado = reducirEstado(estado, accion, crearRngSemilla(1));
    expect(resultado.error).not.toBeNull();
    expect(resultado.estado).toBe(estado);
  });

  it('red de seguridad: una acción de votación llegada después del deadline de armado fuerza la transición antes de evaluarse', () => {
    const estado = crearEstadoDePrueba({
      faseGlobal: 'armado',
      armado: {
        deadline: 1_000,
        asignaciones: {
          j1: { DC: { tipo: 'jugador', jugadorId: 1 } },
          j2: { DC: { tipo: 'jugador', jugadorId: 2 } },
        },
        listos: { j1: false, j2: false },
      },
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });

    const resultado = reducirEstado(
      estado,
      { tipo: 'votarCategoria', jugadorId: 'j1', slot: 'DC', candidatoId: 'j1' },
      crearRngSemilla(1),
      2_000, // "ahora" posterior al deadline (1_000)
    );

    expect(resultado.error).toBeNull();
    expect(resultado.estado.faseGlobal).toBe('votacion');
    expect(resultado.estado.armado).toBeNull();
    const categoriaDC = resultado.estado.votacion!.categorias.find((c) => c.slot === 'DC')!;
    expect(categoriaDC.votos).toEqual({ j1: 'j1' });
  });

  it('el safety net no dispara si el deadline todavía no venció', () => {
    const estado = crearEstadoDePrueba({
      faseGlobal: 'armado',
      armado: {
        deadline: 10_000,
        asignaciones: { j1: {}, j2: {} },
        listos: { j1: false, j2: false },
      },
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });
    // Solo j1 confirma "Listo" — falta j2, así que la fase no debería
    // completarse todavía (ni por "todos listos" ni por el safety net).
    const resultado = reducirEstado(
      estado,
      { tipo: 'marcarListoArmado', jugadorId: 'j1' },
      crearRngSemilla(1),
      2_000,
    );
    expect(resultado.error).toBeNull();
    expect(resultado.estado.faseGlobal).toBe('armado');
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

describe('reducirEstado — intercambio', () => {
  it('propone y acepta un intercambio completo vía el reducer', () => {
    const estado: GameState = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 1000 }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', presupuesto: 1000 }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });

    const r1 = reducirEstado(
      estado,
      {
        tipo: 'proponerIntercambio',
        jugadorId: 'j1',
        paraId: 'j2',
        ofreceDinero: 100,
        ofreceEntradas: [],
        pideDinero: 0,
        pideEntradas: [],
      },
      crearRngSemilla(1),
    );
    expect(r1.error).toBeNull();
    const propuestaId = r1.estado.intercambios[0]!.id;

    const r2 = reducirEstado(
      r1.estado,
      { tipo: 'aceptarIntercambio', jugadorId: 'j2', propuestaId },
      crearRngSemilla(1),
    );
    expect(r2.error).toBeNull();
    expect(r2.estado.intercambios).toHaveLength(0);
    expect(r2.estado.jugadores.find((j) => j.id === 'j1')!.presupuesto).toBe(900);
    expect(r2.estado.jugadores.find((j) => j.id === 'j2')!.presupuesto).toBe(1100);
  });

  it('funciona sin que sea el turno de ninguno de los dos', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
        crearJugadorEnPartidaDePrueba({ id: 'j3' }),
      ],
      ordenAsientos: ['j1', 'j2', 'j3'],
      turnoActualIndex: 2, // le toca a j3, no a j1 ni j2
    });
    const resultado = reducirEstado(
      estado,
      {
        tipo: 'proponerIntercambio',
        jugadorId: 'j1',
        paraId: 'j2',
        ofreceDinero: 0,
        ofreceEntradas: [],
        pideDinero: 0,
        pideEntradas: [],
      },
      crearRngSemilla(1),
    );
    expect(resultado.error).toBeNull();
  });

  it('bloquea las 4 acciones de intercambio durante la fase de armado', () => {
    const estado = crearEstadoDePrueba({
      faseGlobal: 'armado',
      armado: {
        deadline: Date.now() + 1_000_000,
        asignaciones: { j1: {}, j2: {} },
        listos: { j1: false, j2: false },
      },
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });
    const resultado = reducirEstado(
      estado,
      {
        tipo: 'proponerIntercambio',
        jugadorId: 'j1',
        paraId: 'j2',
        ofreceDinero: 0,
        ofreceEntradas: [],
        pideDinero: 0,
        pideEntradas: [],
      },
      crearRngSemilla(1),
    );
    expect(resultado.error).not.toBeNull();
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
    const clubesCatalogo = [crearClubDePrueba(), crearClubDePrueba()];

    let estado: GameState = crearEstadoInicial(
      jugadoresCatalogo,
      tecnicosCatalogo,
      clubesCatalogo,
      ['Ana', 'Beto'],
      { totalRondas: 3 },
      crearRngSemilla(1),
    );
    const rng = crearRngSemilla(42);

    // Fase de selección de club: en orden de turno, uno por jugador.
    for (const [jugadorId, club] of [
      ['j1', clubesCatalogo[0]!],
      ['j2', clubesCatalogo[1]!],
    ] as const) {
      const r = reducirEstado(estado, { tipo: 'elegirClub', jugadorId, clubId: club.id }, rng);
      expect(r.error).toBeNull();
      estado = r.estado;
    }
    expect(estado.faseGlobal).toBe('preparacion');

    // Fase de preparación: 6 sobres gratis por jugador.
    for (const jugadorId of ['j1', 'j2']) {
      for (let i = 0; i < SOBRES_INICIALES_POR_JUGADOR; i++) {
        const r = reducirEstado(estado, { tipo: 'abrirSobreInicial', jugadorId }, rng);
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
  if (estado.faseGlobal === 'armado') {
    // Nadie asigna ninguna carta: ejercita el camino de armado 100% vacío
    // (empate global 0-0 entre todos, resuelto por desempate final).
    const jugadorId = estado.ordenAsientos.find((id) => !estado.armado!.listos[id])!;
    return { tipo: 'marcarListoArmado', jugadorId };
  }

  if (estado.faseGlobal === 'votacion') {
    const votacion = estado.votacion!;
    if (votacion.desempateFinal) {
      const desempate = votacion.desempateFinal;
      const jugadorId = estado.ordenAsientos.find((id) => desempate.votos[id] === undefined)!;
      return { tipo: 'votarDesempateFinal', jugadorId, candidatoId: desempate.empatados[0]! };
    }
    const categoria = votacion.categorias.find(
      (c) => c.ganadorId === null && c.candidatos.length > 0,
    )!;
    const jugadorId = estado.ordenAsientos.find((id) => categoria.votos[id] === undefined)!;
    return {
      tipo: 'votarCategoria',
      jugadorId,
      slot: categoria.slot,
      candidatoId: categoria.candidatos[0]!,
    };
  }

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
