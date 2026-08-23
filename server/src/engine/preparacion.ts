import {
  FORMACION_POSICIONES,
  LIGAS_PRINCIPALES,
  type Club,
  type ConfiguracionPartida,
  type GameState,
  type Jugador,
  type JugadorEnPartida,
  type Tecnico,
} from '@mut/shared';
import { buscarJugador } from './bankruptcy.js';
import { crearMazoInicial } from './cartasPrensa.js';
import { marcarJugadorExtraido, poolLigaPosicion, sortearJugadorLiga } from './pools.js';
import { indiceUniforme, type Rng } from './rng.js';

export const SOBRES_INICIALES_POR_JUGADOR = 6;

function crearJugadorEnPartida(id: string, nombre: string): JugadorEnPartida {
  return {
    id,
    nombre,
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
  };
}

/**
 * Sección 1: presupuesto inicial de $1000M para todos. Arranca en
 * `'seleccionClub'` (sección 8 gap #1) — recién al completarse esa fase
 * `iniciarFasePreparacion` habilita los 6 sobres gratis por jugador antes
 * de habilitar el tablero.
 */
export function crearEstadoInicial(
  jugadores: readonly Jugador[],
  tecnicos: readonly Tecnico[],
  clubes: readonly Club[],
  nombresJugadores: readonly string[],
  configuracion: ConfiguracionPartida,
  rng: Rng,
): GameState {
  const jugadoresEnPartida = nombresJugadores.map((nombre, i) =>
    crearJugadorEnPartida(`j${i + 1}`, nombre),
  );
  const ordenAsientos = jugadoresEnPartida.map((j) => j.id);

  return {
    configuracion,
    catalogo: { jugadores: [...jugadores], tecnicos: [...tecnicos], clubes: [...clubes] },
    faseGlobal: 'seleccionClub',
    preparacion: null,
    armado: null,
    votacion: null,
    jugadores: jugadoresEnPartida,
    ordenAsientos,
    turnoActualIndex: 0,
    rondaActual: 1,
    dobleConsecutivos: 0,
    pendienteAvanzarTurno: false,
    faseTurno: { tipo: 'esperandoTirada' },
    celdas: Array.from({ length: 40 }, () => ({ ventanaRenegociacion: null })),
    faseSubasta: null,
    pools: { jugadoresExtraidos: new Set(), tecnicosExtraidos: new Set() },
    mazoPrensa: crearMazoInicial(rng),
    palcoDelClub: 0,
    eventos: [],
    intercambios: [],
    siguienteIdIntercambio: 0,
  };
}

/**
 * Arranca la fase de apertura de sobres iniciales (llamada por
 * `crearEstadoInicial`'s siguiente paso, `seleccionClub.ts`, al completarse
 * la selección de club) — todos en 0, en paralelo.
 */
export function iniciarFasePreparacion(estado: GameState): void {
  const sobresAbiertosPorJugador: Record<string, number> = {};
  for (const id of estado.ordenAsientos) sobresAbiertosPorJugador[id] = 0;
  estado.faseGlobal = 'preparacion';
  estado.preparacion = { sobresAbiertosPorJugador };
}

/**
 * 6 sobres gratuitos por jugador (sección 1): misma mecánica de
 * elegibilidad que un sobre normal del tablero (pool por liga/posición,
 * tiers por percentil), pero 100% aleatorios — el jugador no elige liga ni
 * posición, las sortea el motor — sin costo y restringidos a las 8 ligas
 * principales (paridad con las celdas de liga reales — no hay concepto de
 * "celda más cara" en preparación, así que siempre sortea a las
 * probabilidades regulares 25/50/25). Sin gateo de turno: cada jugador abre
 * sus 6 en paralelo e independiente (decisión de UX — vista de "galería",
 * no ceremonia secuencial), el tablero arranca recién cuando todos
 * completaron los suyos.
 */
export function abrirSobreInicial(estado: GameState, jugadorId: string, rng: Rng): string | null {
  if (estado.faseGlobal !== 'preparacion' || !estado.preparacion) {
    return 'No estamos en la fase de preparación';
  }
  const abiertos = estado.preparacion.sobresAbiertosPorJugador[jugadorId];
  if (abiertos === undefined) {
    return 'Jugador desconocido';
  }
  if (abiertos >= SOBRES_INICIALES_POR_JUGADOR) {
    return 'Ya abriste tus 6 sobres iniciales';
  }

  const jugador = buscarJugador(estado, jugadorId);
  const ligaId = LIGAS_PRINCIPALES[indiceUniforme(rng, LIGAS_PRINCIPALES.length)]!;
  const posicion = FORMACION_POSICIONES[indiceUniforme(rng, FORMACION_POSICIONES.length)]!;
  const pool = poolLigaPosicion(
    estado.catalogo.jugadores,
    estado.pools.jugadoresExtraidos,
    ligaId,
    posicion,
  );
  const jugadorSorteado = sortearJugadorLiga(pool, false, rng);
  if (jugadorSorteado) {
    jugador.miClub.push({
      tipo: 'jugador',
      jugador: jugadorSorteado,
      origen: { tipo: 'liga', ligaId },
      posicionElegida: posicion,
    });
    marcarJugadorExtraido(estado.pools.jugadoresExtraidos, jugadorSorteado.id);
  }
  estado.preparacion.sobresAbiertosPorJugador[jugadorId] = abiertos + 1;

  const todosCompletaron = Object.values(estado.preparacion.sobresAbiertosPorJugador).every(
    (n) => n >= SOBRES_INICIALES_POR_JUGADOR,
  );
  if (todosCompletaron) {
    estado.faseGlobal = 'tablero';
    estado.preparacion = null;
    estado.turnoActualIndex = 0;
  }
  return null;
}
