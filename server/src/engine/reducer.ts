import type { Accion, GameState, ResultadoAccion } from '@mut/shared';
import { asignarSlotArmado, marcarListoArmado, venceFaseArmado } from './armado.js';
import {
  activarDobleFichaje,
  declinarEleccionCarta,
  elegirCambioDeAgente,
  elegirRoboJugador,
} from './cartasPrensa.js';
import { comprarSobre, elegirPosicionSobre } from './compras.js';
import {
  aceptarIntercambio,
  cancelarIntercambio,
  proponerIntercambio,
  rechazarIntercambio,
} from './intercambio.js';
import { abrirSobreInicial } from './preparacion.js';
import type { Rng } from './rng.js';
import { forzarRenegociacion } from './renegociacion.js';
import { elegirClub } from './seleccionClub.js';
import { declinarYSubastar, ofertarSubasta, pasarSubasta } from './subastas.js';
import { avanzarTurno, pagarFianzaDescendido, tirarDados } from './turnos.js';
import { votarCategoria, votarDesempateFinal } from './votacion.js';

/** Fase requerida por cada tipo de acción — lo no listado exige `'tablero'` (default histórico). */
const FASE_REQUERIDA: Partial<Record<Accion['tipo'], GameState['faseGlobal']>> = {
  elegirClub: 'seleccionClub',
  abrirSobreInicial: 'preparacion',
  asignarSlotArmado: 'armado',
  marcarListoArmado: 'armado',
  votarCategoria: 'votacion',
  votarDesempateFinal: 'votacion',
};

/**
 * Intercambio (sección 3, "libre en cualquier momento"): no encaja en
 * `FASE_REQUERIDA` porque no exige una única fase fija, sino "cualquiera
 * menos armado" (ahí las cartas quedan referenciadas por
 * `armado.asignaciones` — moverlas dejaría una referencia colgante).
 * `'finalizado'` ya está bloqueado más abajo para toda acción.
 */
const ACCIONES_INTERCAMBIO = new Set<Accion['tipo']>([
  'proponerIntercambio',
  'aceptarIntercambio',
  'rechazarIntercambio',
  'cancelarIntercambio',
]);

/**
 * Único punto de entrada del motor: `(GameState, Accion, Rng, ahora?) →
 * GameState`. `ahora` es un 4º parámetro opcional (default `Date.now()`,
 * compatible con todos los call sites existentes) que solo se usa como red
 * de seguridad de la fase de armado (ver más abajo) — sin red, sin I/O, sin
 * `Math.random` directo (todo el azar pasa por `rng`). Clona el estado una
 * vez (copy-on-write vía `structuredClone`, soporta `Set` nativamente en
 * Node 22) y despacha a cada módulo, que muta el clon imperativamente — la
 * referencia `estado` recibida nunca se toca.
 */
export function reducirEstado(
  estado: GameState,
  accion: Accion,
  rng: Rng,
  ahora: number = Date.now(),
): ResultadoAccion {
  const clon = structuredClone(estado);

  // Red de seguridad: si el timer de la Room no llegó a disparar por algún
  // motivo, cualquier acción que llegue después del deadline de armado
  // fuerza la transición a votación ANTES de evaluarse contra esa acción.
  if (clon.faseGlobal === 'armado' && clon.armado && ahora >= clon.armado.deadline) {
    venceFaseArmado(clon);
  }

  const error = despachar(clon, accion, rng);
  if (error) {
    return { estado, error };
  }

  // Si la cadena de efectos de esta acción terminó de resolverse
  // (faseTurno volvió a 'esperandoTirada') y correspondía pasar el turno al
  // siguiente jugador, lo hacemos acá — el único lugar que decide esto.
  if (
    clon.faseGlobal === 'tablero' &&
    clon.faseTurno.tipo === 'esperandoTirada' &&
    clon.pendienteAvanzarTurno
  ) {
    clon.pendienteAvanzarTurno = false;
    avanzarTurno(clon, ahora);
  }

  return { estado: clon, error: null };
}

function despachar(estado: GameState, accion: Accion, rng: Rng): string | null {
  if (estado.faseGlobal === 'finalizado') {
    return 'La partida ya terminó';
  }
  if (ACCIONES_INTERCAMBIO.has(accion.tipo)) {
    if (estado.faseGlobal === 'armado') {
      return 'No se puede intercambiar durante la fase de armado';
    }
  } else {
    const faseRequerida = FASE_REQUERIDA[accion.tipo] ?? 'tablero';
    if (estado.faseGlobal !== faseRequerida) {
      return `Esta acción no corresponde a la fase actual (${estado.faseGlobal})`;
    }
  }

  switch (accion.tipo) {
    case 'elegirClub':
      return elegirClub(estado, accion.jugadorId, accion.clubId);
    case 'abrirSobreInicial':
      return abrirSobreInicial(estado, accion.jugadorId, rng);
    case 'tirarDados':
      return tirarDados(estado, accion.jugadorId, rng);
    case 'comprarSobre':
      return comprarSobre(estado, accion.jugadorId, rng);
    case 'declinarYSubastar':
      return declinarYSubastar(estado, accion.jugadorId);
    case 'ofertarSubasta':
      return ofertarSubasta(estado, accion.jugadorId, accion.monto, rng);
    case 'pasarSubasta':
      return pasarSubasta(estado, accion.jugadorId, rng);
    case 'elegirPosicionSobre':
      return elegirPosicionSobre(estado, accion.jugadorId, accion.posicion, rng);
    case 'forzarRenegociacion':
      return forzarRenegociacion(estado, accion.jugadorId, accion.celdaIndex);
    case 'pagarFianzaDescendido':
      return pagarFianzaDescendido(estado, accion.jugadorId);
    case 'activarDobleFichaje':
      return activarDobleFichaje(estado, accion.jugadorId);
    case 'elegirRoboJugador':
      return elegirRoboJugador(estado, accion.jugadorId, accion.rivalId, accion.jugadorObjetivoId);
    case 'elegirCambioDeAgente':
      return elegirCambioDeAgente(estado, accion.jugadorId, accion.jugadorObjetivoId, rng);
    case 'declinarEleccionCarta':
      return declinarEleccionCarta(estado, accion.jugadorId);
    case 'asignarSlotArmado':
      return asignarSlotArmado(estado, accion.jugadorId, accion.slot, accion.entrada);
    case 'marcarListoArmado':
      return marcarListoArmado(estado, accion.jugadorId);
    case 'votarCategoria':
      return votarCategoria(estado, accion.jugadorId, accion.slot, accion.candidatoId);
    case 'votarDesempateFinal':
      return votarDesempateFinal(estado, accion.jugadorId, accion.candidatoId);
    case 'proponerIntercambio':
      return proponerIntercambio(
        estado,
        accion.jugadorId,
        accion.paraId,
        accion.ofreceDinero,
        accion.ofreceEntradas,
        accion.pideDinero,
        accion.pideEntradas,
      );
    case 'aceptarIntercambio':
      return aceptarIntercambio(estado, accion.jugadorId, accion.propuestaId);
    case 'rechazarIntercambio':
      return rechazarIntercambio(estado, accion.jugadorId, accion.propuestaId);
    case 'cancelarIntercambio':
      return cancelarIntercambio(estado, accion.jugadorId, accion.propuestaId);
  }
}
