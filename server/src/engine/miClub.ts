import type { JugadorEnPartida } from '@mut/shared';
import { indiceUniforme, type Rng } from './rng.js';

/**
 * Quita un jugador (tipo 'jugador', nunca técnico) aleatorio de Mi Club —
 * usado por la carta "Lesión de último minuto" y por la pérdida forzada en
 * el 3er turno fallido de Descendido. No-op si no hay ninguno. El jugador
 * quitado NO vuelve al pool (la unicidad global es permanente).
 */
export function quitarJugadorAleatorio(jugador: JugadorEnPartida, rng: Rng): void {
  const indices: number[] = [];
  jugador.miClub.forEach((entrada, i) => {
    if (entrada.tipo === 'jugador') indices.push(i);
  });
  if (indices.length === 0) return;
  const elegido = indices[indiceUniforme(rng, indices.length)];
  if (elegido !== undefined) jugador.miClub.splice(elegido, 1);
}
