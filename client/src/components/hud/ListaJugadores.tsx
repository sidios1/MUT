import type { JugadorEnPartida } from '@mut/shared';

interface Props {
  jugadores: JugadorEnPartida[];
  jugadorEnTurnoId: string | undefined;
}

export function ListaJugadores({ jugadores, jugadorEnTurnoId }: Props) {
  return (
    <div className="hud-jugadores">
      {jugadores.map((jugador) => (
        <div
          key={jugador.id}
          className={`jugador${jugador.id === jugadorEnTurnoId ? ' en-turno' : ''}`}
        >
          <span className="avatar-mini">{jugador.nombre.charAt(0).toUpperCase()}</span>
          <span className="jugador-texto">
            {jugador.nombre}
            {jugador.quebrado ? ' (quebrado)' : jugador.enDescendido ? ' (Descendido)' : ''}
          </span>
          <span className="jugador-presupuesto">${jugador.presupuesto}M</span>
        </div>
      ))}
    </div>
  );
}
