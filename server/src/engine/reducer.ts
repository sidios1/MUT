import type { Accion, GameState, ResultadoAccion } from '@mut/shared';
import {
  activarDobleFichaje,
  declinarEleccionCarta,
  elegirCambioDeAgente,
  elegirRoboJugador,
} from './cartasPrensa.js';
import { comprarSobre, elegirPosicionSobre } from './compras.js';
import { abrirSobreInicial } from './preparacion.js';
import type { Rng } from './rng.js';
import { forzarRenegociacion } from './renegociacion.js';
import { declinarYSubastar, ofertarSubasta, pasarSubasta } from './subastas.js';
import { avanzarTurno, pagarFianzaDescendido, tirarDados } from './turnos.js';

/**
 * Único punto de entrada del motor: `(GameState, Accion) → GameState`, sin
 * red, sin I/O, sin `Math.random` directo (todo el azar pasa por `rng`).
 * Clona el estado una vez (copy-on-write vía `structuredClone`, soporta
 * `Set` nativamente en Node 22) y despacha a cada módulo, que muta el clon
 * imperativamente — la referencia `estado` recibida nunca se toca.
 */
export function reducirEstado(estado: GameState, accion: Accion, rng: Rng): ResultadoAccion {
  const clon = structuredClone(estado);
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
    avanzarTurno(clon);
  }

  return { estado: clon, error: null };
}

function despachar(estado: GameState, accion: Accion, rng: Rng): string | null {
  if (estado.faseGlobal === 'finalizado') {
    return 'La partida ya terminó';
  }
  if (accion.tipo === 'abrirSobreInicial') {
    if (estado.faseGlobal !== 'preparacion') {
      return 'No estamos en la fase de preparación';
    }
  } else if (estado.faseGlobal !== 'tablero') {
    return 'Todavía estamos en la fase de preparación';
  }

  switch (accion.tipo) {
    case 'abrirSobreInicial':
      return abrirSobreInicial(estado, accion.jugadorId, accion.ligaId, accion.posicion, rng);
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
  }
}
