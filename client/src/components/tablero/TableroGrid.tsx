import { CELDAS } from '@mut/shared';
import type { EstadoCelda, JugadorEnPartida } from '@mut/shared';
import { escudoClubUrl } from '../../tablero/rutasImagenes.js';
import { Celda } from './Celda.js';
import { CampoCentral } from './CampoCentral.js';
import { Ficha } from './Ficha.js';

const COLORES_FICHA = ['#e0b23a', '#3fb6cf', '#e0533a', '#7ad17a', '#c37ae0', '#e0e0e0'];

interface Props {
  celdas: EstadoCelda[];
  jugadores: JugadorEnPartida[];
  /** jugadorId -> cuántos pasos animar antes de llegar a su posición actual (0 = sin animación). */
  pasosPendientesPorJugador: Record<string, number>;
}

export function TableroGrid({ celdas, jugadores, pasosPendientesPorJugador }: Props) {
  const jugadoresPorCelda = new Map<number, JugadorEnPartida[]>();
  for (const jugador of jugadores) {
    if (jugador.quebrado) continue;
    const lista = jugadoresPorCelda.get(jugador.posicionTablero) ?? [];
    lista.push(jugador);
    jugadoresPorCelda.set(jugador.posicionTablero, lista);
  }

  return (
    <div className="tablero-marco">
      <div className="tablero-grid">
        {CELDAS.map((celda) => (
          <Celda
            key={celda.indice}
            celda={celda}
            estadoCelda={celdas[celda.indice] ?? { ventanaRenegociacion: null }}
          />
        ))}
        <CampoCentral />
        {jugadores
          .filter((j) => !j.quebrado)
          .map((jugador, indiceGlobal) => {
            const enLaMismaCelda = jugadoresPorCelda.get(jugador.posicionTablero) ?? [jugador];
            return (
              <Ficha
                key={jugador.id}
                jugadorId={jugador.id}
                nombre={jugador.nombre}
                color={COLORES_FICHA[indiceGlobal % COLORES_FICHA.length] ?? '#e0e0e0'}
                escudoUrl={jugador.clubTokenId != null ? escudoClubUrl(jugador.clubTokenId) : ''}
                posicionTablero={jugador.posicionTablero}
                pasosPendientes={pasosPendientesPorJugador[jugador.id] ?? 0}
                offsetIndex={enLaMismaCelda.indexOf(jugador)}
                offsetTotal={enLaMismaCelda.length}
              />
            );
          })}
      </div>
    </div>
  );
}
