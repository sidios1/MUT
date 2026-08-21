import type { EntradaMiClub, EventoLog, JugadorEnPartida } from '@mut/shared';

/**
 * `estado.eventos` es una ventana deslizante de como máximo 3 elementos
 * (recortada en `server/src/rooms/proyeccion.ts`) del historial real y
 * siempre-creciente del motor. Dado el array anterior y el nuevo, esta
 * función devuelve solo los eventos realmente nuevos desde la última vez
 * — busca el mayor solape entre la cola de `anteriores` y el comienzo de
 * `nuevos` (ambos son sufijos consecutivos del mismo historial infinito).
 */
export function eventosNuevos(anteriores: EventoLog[], nuevos: EventoLog[]): EventoLog[] {
  for (let solape = Math.min(anteriores.length, nuevos.length); solape >= 0; solape--) {
    const colaAnteriores = JSON.stringify(anteriores.slice(anteriores.length - solape));
    const inicioNuevos = JSON.stringify(nuevos.slice(0, solape));
    if (colaAnteriores === inicioNuevos) {
      return nuevos.slice(solape);
    }
  }
  return nuevos;
}

/**
 * Cuántas celdas debe animar cada ficha antes de llegar a su
 * `posicionTablero` actual, comparando contra el snapshot anterior de
 * jugadores. `null` como `anteriores` (primer render) no anima nada.
 */
export function pasosPendientesPorJugador(
  anteriores: JugadorEnPartida[] | null,
  nuevos: JugadorEnPartida[],
): Record<string, number> {
  const resultado: Record<string, number> = {};
  if (!anteriores) return resultado;
  for (const jugadorNuevo of nuevos) {
    const jugadorViejo = anteriores.find((j) => j.id === jugadorNuevo.id);
    if (!jugadorViejo || jugadorViejo.posicionTablero === jugadorNuevo.posicionTablero) continue;
    resultado[jugadorNuevo.id] =
      (((jugadorNuevo.posicionTablero - jugadorViejo.posicionTablero) % 40) + 40) % 40;
  }
  return resultado;
}

/**
 * No existe un evento dedicado "carta revelada" — la carta sacada se
 * empuja directo a `miClub`. Esta función detecta esas cartas nuevas por
 * diffing, por jugador. Usa `slice(viejo.miClub.length)` (no asume "como
 * máximo 1 entrada nueva por tick"): Colyseus puede coalescer varias
 * mutaciones rápidas en un solo patch (ej. dos sobres abiertos seguido),
 * así que hay que capturar todas las entradas agregadas desde el último
 * snapshot, no solo la última.
 */
export function revelacionesNuevasPorJugador(
  anteriores: JugadorEnPartida[] | null,
  nuevos: JugadorEnPartida[],
): Record<string, EntradaMiClub[]> {
  const resultado: Record<string, EntradaMiClub[]> = {};
  if (!anteriores) return resultado;
  for (const jugadorNuevo of nuevos) {
    const jugadorViejo = anteriores.find((j) => j.id === jugadorNuevo.id);
    if (!jugadorViejo) continue;
    const nuevasEntradas = jugadorNuevo.miClub.slice(jugadorViejo.miClub.length);
    if (nuevasEntradas.length > 0) resultado[jugadorNuevo.id] = nuevasEntradas;
  }
  return resultado;
}
