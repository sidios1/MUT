import type { EventoLog } from '@mut/shared';
import { formatoEvento } from '../formatoEventos.js';

interface Props {
  eventos: EventoLog[];
  nombrePorJugador: Record<string, string>;
}

/** Últimos eventos (el servidor ya los recorta a 3 antes de mandarlos por red). */
export function LogEventos({ eventos, nombrePorJugador }: Props) {
  if (eventos.length === 0) return null;
  return (
    <div className="hud-log-panel">
      <ul className="hud-log">
        {eventos.map((evento, i) => (
          // Sin id estable en EventoLog (a propósito, ver shared/src/types/game.ts) — el
          // índice alcanza porque este array ya es un snapshot fijo de longitud <= 3.
          <li key={i}>{formatoEvento(evento, { nombrePorJugador })}</li>
        ))}
      </ul>
    </div>
  );
}
