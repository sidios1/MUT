import type { GameState, JugadorEnPartida } from '@mut/shared';

/**
 * Sección 3.3: un pago obligatorio que deja el presupuesto en $0 o negativo
 * dispara quiebra inmediata, sin liquidación forzada de activos. Muta
 * `jugador` in-place (consistente con el copy-on-write del reducer) y
 * devuelve si quebró. Centraliza el push del evento `'quiebra'` (recibe
 * `estado` para eso) así ningún call site nuevo se olvida de emitirlo.
 */
export function aplicarPagoObligatorio(
  estado: GameState,
  jugador: JugadorEnPartida,
  monto: number,
): boolean {
  jugador.presupuesto -= monto;
  if (jugador.presupuesto <= 0) {
    jugador.quebrado = true;
    estado.eventos.push({ tipo: 'quiebra', jugadorId: jugador.id });
    return true;
  }
  return false;
}

export function jugadorPuedeCubrir(jugador: JugadorEnPartida, monto: number): boolean {
  return jugador.presupuesto - monto > 0;
}

export function buscarJugador(estado: GameState, jugadorId: string): JugadorEnPartida {
  const jugador = estado.jugadores.find((j) => j.id === jugadorId);
  if (!jugador) {
    throw new Error(`Jugador desconocido: ${jugadorId}`);
  }
  return jugador;
}

export function contarJugadoresActivos(estado: GameState): number {
  return estado.jugadores.filter((j) => !j.quebrado).length;
}

/**
 * `jugadorId` es quien tiene el turno global actual — usado por toda acción
 * que ocurre dentro del "turno" de un jugador (tirar dados, comprar,
 * declinar y subastar, elegir posición, resolver una elección de carta,
 * pagar la fianza de Descendido). Las acciones de subasta (`ofertarSubasta`
 * / `pasarSubasta`) usan la rotación propia de `faseSubasta`, no esto — ahí
 * puede actuar cualquier jugador activo, no solo el dueño del turno global.
 * `forzarRenegociacion` tampoco lo usa: se valida por estar parado en la
 * celda, no por turno (sección 3: "cualquiera que caiga ahí").
 */
export function esTurnoDe(estado: GameState, jugadorId: string): boolean {
  return estado.ordenAsientos[estado.turnoActualIndex] === jugadorId;
}
