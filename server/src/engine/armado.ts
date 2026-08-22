import {
  MAPEO_SLOT_POSICION,
  type EstadoArmado,
  type GameState,
  type ReferenciaEntrada,
  type SlotArmado,
} from '@mut/shared';
import { buscarJugador } from './bankruptcy.js';
import { crearEstadoVotacion, intentarResolverResultadoFinal } from './votacion.js';

export const MINUTOS_ARMADO_POR_DEFECTO = 5;

function mismaEntrada(a: ReferenciaEntrada, b: ReferenciaEntrada): boolean {
  return a.tipo === 'jugador' && b.tipo === 'jugador'
    ? a.jugadorId === b.jugadorId
    : a.tipo === 'tecnico' && b.tipo === 'tecnico' && a.tecnicoId === b.tecnicoId;
}

/**
 * Sección 7: arranca la fase de armado (5 minutos configurables,
 * `configuracion.minutosArmado`, default `MINUTOS_ARMADO_POR_DEFECTO`) para
 * todos los `ordenAsientos` — incluidos los jugadores en quiebra (sección
 * 3.3: "vuelve a participar normalmente en la fase de armado y votación
 * final"). Llamada por `avanzarTurno` en vez de ir directo a
 * `'finalizado'`.
 */
export function iniciarFaseArmado(estado: GameState, ahora: number): void {
  const minutos = estado.configuracion.minutosArmado ?? MINUTOS_ARMADO_POR_DEFECTO;
  const asignaciones: EstadoArmado['asignaciones'] = {};
  const listos: EstadoArmado['listos'] = {};
  for (const id of estado.ordenAsientos) {
    asignaciones[id] = {};
    listos[id] = false;
  }
  estado.faseGlobal = 'armado';
  estado.armado = { deadline: ahora + minutos * 60000, asignaciones, listos };
}

/**
 * Pone (o quita, con `entrada:null`) una carta del `miClub` del propio
 * jugador en un slot de su formación. Para slots de cancha, exige que
 * `EntradaMiClub.posicionElegida` coincida con `MAPEO_SLOT_POSICION[slot]`
 * — la carta se compró/sorteó para esa posición, no se reasigna acá. Lo
 * que no se usa queda en banca sin efecto en la votación (sección 7).
 */
export function asignarSlotArmado(
  estado: GameState,
  jugadorId: string,
  slot: SlotArmado,
  entrada: ReferenciaEntrada | null,
): string | null {
  if (!estado.armado) return 'No estamos en la fase de armado';
  const asignacionesJugador = estado.armado.asignaciones[jugadorId];
  if (!asignacionesJugador) return 'Jugador desconocido';

  if (entrada === null) {
    delete asignacionesJugador[slot];
    return null;
  }

  const jugador = buscarJugador(estado, jugadorId);
  const entradaMiClub = jugador.miClub.find((e) =>
    entrada.tipo === 'jugador'
      ? e.tipo === 'jugador' && e.jugador.id === entrada.jugadorId
      : e.tipo === 'tecnico' && e.tecnico.id === entrada.tecnicoId,
  );
  if (!entradaMiClub) return 'Esa carta no está en tu Mi Club';

  if (slot === 'TECNICO') {
    if (entradaMiClub.tipo !== 'tecnico') return 'Ese slot es solo para técnicos';
  } else {
    if (entradaMiClub.tipo !== 'jugador') return 'Ese slot es solo para jugadores de cancha';
    if (entradaMiClub.posicionElegida !== MAPEO_SLOT_POSICION[slot]) {
      return `Esa carta es de posición ${entradaMiClub.posicionElegida}, no corresponde al slot ${slot}`;
    }
  }

  const yaUsadaEnOtroSlot = Object.entries(asignacionesJugador).some(
    ([otroSlot, ref]) => otroSlot !== slot && mismaEntrada(ref, entrada),
  );
  if (yaUsadaEnOtroSlot) return 'Esa carta ya está puesta en otro slot';

  asignacionesJugador[slot] = entrada;
  return null;
}

/** Fin anticipado (decisión de conveniencia, no del reglamento): si todos confirman antes del timer, no hace falta esperarlo. */
export function marcarListoArmado(estado: GameState, jugadorId: string): string | null {
  if (!estado.armado) return 'No estamos en la fase de armado';
  if (estado.armado.listos[jugadorId] === undefined) return 'Jugador desconocido';

  estado.armado.listos[jugadorId] = true;
  const todosListos = estado.ordenAsientos.every((id) => estado.armado!.listos[id]);
  if (todosListos) venceFaseArmado(estado);
  return null;
}

/**
 * Congela `asignaciones` tal cual estén (sin autocompletado — un slot sin
 * asignar queda vacío, sección 7) y abre la votación. Llamada tanto por el
 * timer real de la Room como por el safety net del reducer si una acción
 * tardía llega después del `deadline`.
 */
export function venceFaseArmado(estado: GameState): void {
  if (estado.faseGlobal !== 'armado' || !estado.armado) return;
  const votacion = crearEstadoVotacion(estado);
  estado.faseGlobal = 'votacion';
  estado.votacion = votacion;
  estado.armado = null;
  // Si todas las categorías ya quedaron auto-resueltas (0/1 candidato en
  // las 12), no hace falta ningún voto para determinar el resultado final.
  intentarResolverResultadoFinal(estado);
}
