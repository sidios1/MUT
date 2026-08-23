import type { EstadoCelda, GameState, JugadorEnPartida } from '@mut/shared';

let siguienteIdJugador = 1;

export function crearJugadorEnPartidaDePrueba(
  overrides: Partial<JugadorEnPartida> = {},
): JugadorEnPartida {
  const id = overrides.id ?? `j${siguienteIdJugador++}`;
  return {
    id,
    nombre: `Jugador ${id}`,
    presupuesto: 1000,
    posicionTablero: 0,
    miClub: [],
    clubTokenId: null,
    quebrado: false,
    enDescendido: false,
    intentosDescendidoUsados: 0,
    saltarProximoTurno: false,
    descuentoProximaCompra: false,
    primeraVueltaCompletada: false,
    ...overrides,
  };
}

function crearCeldasVacias(): EstadoCelda[] {
  return Array.from({ length: 40 }, () => ({ ventanaRenegociacion: null }));
}

/**
 * Construye un GameState mínimo válido en fase 'tablero' sin pasar por
 * `crearEstadoInicial`/preparación — para tests de módulos individuales
 * (compras, subastas, renegociación, cartas, turnos) que no necesitan
 * ejercitar el flujo completo de preparación.
 */
export function crearEstadoDePrueba(overrides: Partial<GameState> = {}): GameState {
  const jugadores = overrides.jugadores ?? [
    crearJugadorEnPartidaDePrueba({ id: 'j1' }),
    crearJugadorEnPartidaDePrueba({ id: 'j2' }),
  ];
  return {
    configuracion: { totalRondas: 10 },
    catalogo: { jugadores: [], tecnicos: [], clubes: [] },
    faseGlobal: 'tablero',
    preparacion: null,
    armado: null,
    votacion: null,
    jugadores,
    ordenAsientos: jugadores.map((j) => j.id),
    turnoActualIndex: 0,
    rondaActual: 1,
    dobleConsecutivos: 0,
    pendienteAvanzarTurno: false,
    faseTurno: { tipo: 'esperandoTirada' },
    celdas: crearCeldasVacias(),
    faseSubasta: null,
    pools: { jugadoresExtraidos: new Set(), tecnicosExtraidos: new Set() },
    mazoPrensa: { mazo: Array.from({ length: 16 }, (_, i) => i + 1), descarte: [] },
    palcoDelClub: 0,
    eventos: [],
    intercambios: [],
    siguienteIdIntercambio: 0,
    ...overrides,
  };
}

export function reiniciarContadorEstadoDePrueba(): void {
  siguienteIdJugador = 1;
}
