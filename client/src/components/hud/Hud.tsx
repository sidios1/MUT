import type { EstadoRed } from '../../colyseus/estadoRed.js';
import { TurnoBanner } from './TurnoBanner.js';
import { ListaJugadores } from './ListaJugadores.js';
import { LogEventos } from './LogEventos.js';
import { PanelEstado } from './PanelEstado.js';

interface Props {
  estado: EstadoRed;
  miJugadorId: string | null;
  onTirarDados: () => void;
  onAbrirMiClub: () => void;
  mensajeEstado: string | null;
  error: string | null;
}

export function Hud({
  estado,
  miJugadorId,
  onTirarDados,
  onAbrirMiClub,
  mensajeEstado,
  error,
}: Props) {
  const jugadorEnTurnoId = estado.ordenAsientos[estado.turnoActualIndex];
  const jugadorEnTurno = estado.jugadores.find((j) => j.id === jugadorEnTurnoId);
  const esMiTurno = jugadorEnTurnoId !== undefined && jugadorEnTurnoId === miJugadorId;
  const puedeTirar = esMiTurno && estado.faseTurno.tipo === 'esperandoTirada';
  const nombrePorJugador = Object.fromEntries(estado.jugadores.map((j) => [j.id, j.nombre]));

  return (
    <>
      <div className="hud-top">
        <div className="hud-superior">
          <TurnoBanner
            nombreJugadorEnTurno={jugadorEnTurno?.nombre ?? '—'}
            esMiTurno={esMiTurno}
            puedeTirar={puedeTirar}
            onTirarDados={onTirarDados}
          />
        </div>
        <ListaJugadores jugadores={estado.jugadores} jugadorEnTurnoId={jugadorEnTurnoId} />
      </div>
      <PanelEstado mensaje={mensajeEstado} error={error} />
      <LogEventos eventos={estado.eventos} nombrePorJugador={nombrePorJugador} />
      <button
        type="button"
        className="hud-boton-secundario hud-boton-mi-club"
        onClick={onAbrirMiClub}
      >
        Mi Club
      </button>
    </>
  );
}
