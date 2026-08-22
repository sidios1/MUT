import type { GameState } from '@mut/shared';
import { buscarJugador, esTurnoDe } from './bankruptcy.js';
import { iniciarFasePreparacion } from './preparacion.js';

/**
 * Sección 8 gap #1: cada jugador elige gratis un club como ficha, en orden
 * de turno — conflictos por el mismo club se resuelven estrictamente por
 * ese orden (quien elige primero se lo queda). Reusa `ordenAsientos`/
 * `turnoActualIndex` ya existentes en `GameState` en vez de un sub-estado
 * nuevo: "club ya tomado" se detecta escaneando `jugadores[].clubTokenId`,
 * sin estructura auxiliar. Al elegir el último jugador, arranca
 * `iniciarFasePreparacion` (los 6 sobres gratis en paralelo).
 */
export function elegirClub(estado: GameState, jugadorId: string, clubId: number): string | null {
  if (estado.faseGlobal !== 'seleccionClub') {
    return 'No estamos en la fase de selección de club';
  }
  if (!esTurnoDe(estado, jugadorId)) {
    return 'No es tu turno';
  }
  const club = estado.catalogo.clubes.find((c) => c.id === clubId);
  if (!club) {
    return 'Club desconocido';
  }
  if (estado.jugadores.some((j) => j.clubTokenId === clubId)) {
    return 'Ese club ya fue elegido por otro jugador';
  }

  const jugador = buscarJugador(estado, jugadorId);
  jugador.clubTokenId = clubId;
  estado.turnoActualIndex = (estado.turnoActualIndex + 1) % estado.ordenAsientos.length;

  const todosEligieron = estado.jugadores.every((j) => j.clubTokenId !== null);
  if (todosEligieron) {
    iniciarFasePreparacion(estado);
  }
  return null;
}
