import type { EstadoRed } from '../../colyseus/estadoRed.js';
import { TurnoBanner } from './TurnoBanner.js';
import { ListaJugadores } from './ListaJugadores.js';
import { LogEventos } from './LogEventos.js';
import { PanelEstado } from './PanelEstado.js';

interface PropsSuperior {
  estado: EstadoRed;
  miJugadorId: string | null;
  onTirarDados: () => void;
}

export function HudSuperior({ estado, miJugadorId, onTirarDados }: PropsSuperior) {
  const jugadorEnTurnoId = estado.ordenAsientos[estado.turnoActualIndex];
  const jugadorEnTurno = estado.jugadores.find((j) => j.id === jugadorEnTurnoId);
  const esMiTurno = jugadorEnTurnoId !== undefined && jugadorEnTurnoId === miJugadorId;
  const puedeTirar = esMiTurno && estado.faseTurno.tipo === 'esperandoTirada';

  return (
    <div className="hud-columna-izquierda">
      <div className="hud-tarjeta-turno">
        <TurnoBanner
          nombreJugadorEnTurno={jugadorEnTurno?.nombre ?? '—'}
          esMiTurno={esMiTurno}
          puedeTirar={puedeTirar}
          onTirarDados={onTirarDados}
        />
      </div>
      <ListaJugadores jugadores={estado.jugadores} jugadorEnTurnoId={jugadorEnTurnoId} />
    </div>
  );
}

interface PropsLateral {
  estado: EstadoRed;
  mensajeEstado: string | null;
  error: string | null;
  onAbrirMiClub: () => void;
}

export function HudLateral({ estado, mensajeEstado, error, onAbrirMiClub }: PropsLateral) {
  const nombrePorJugador = Object.fromEntries(estado.jugadores.map((j) => [j.id, j.nombre]));

  return (
    <div className="hud-sidebar">
      <PanelEstado mensaje={mensajeEstado} error={error} />
      <LogEventos eventos={estado.eventos} nombrePorJugador={nombrePorJugador} />
      <button
        type="button"
        className="hud-boton-secundario hud-boton-mi-club"
        onClick={onAbrirMiClub}
      >
        Mi Club
      </button>
    </div>
  );
}
