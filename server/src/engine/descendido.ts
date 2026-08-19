import type { JugadorEnPartida } from '@mut/shared';

/**
 * Sección 5: se entra a Descendido por caer en "Ir a la Cárcel", por 3
 * dobles seguidos, o por la carta "Descendiste" — mismo efecto en los 3 casos.
 */
export function entrarADescendido(jugador: JugadorEnPartida): void {
  jugador.enDescendido = true;
  jugador.intentosDescendidoUsados = 0;
}
