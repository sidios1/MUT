import { useState } from 'react';
import type { Accion } from '@mut/shared';
import type { EstadoRed } from '../../colyseus/estadoRed.js';
import { TurnoBanner } from './TurnoBanner.js';
import { ListaJugadores } from './ListaJugadores.js';
import { LogEventos } from './LogEventos.js';
import { PanelEstado } from './PanelEstado.js';
import { Dados } from './Dados.js';
import { MiClub } from '../sobres/MiClub.js';
import { PanelIntercambio } from '../intercambio/PanelIntercambio.js';

interface PropsSuperior {
  estado: EstadoRed;
  miJugadorId: string | null;
  onTirarDados: () => void;
  ultimaTirada: { dado1: number; dado2: number } | null;
}

export function HudSuperior({ estado, miJugadorId, onTirarDados, ultimaTirada }: PropsSuperior) {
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
        {ultimaTirada && <Dados dado1={ultimaTirada.dado1} dado2={ultimaTirada.dado2} />}
      </div>
      <ListaJugadores jugadores={estado.jugadores} jugadorEnTurnoId={jugadorEnTurnoId} />
    </div>
  );
}

type TabSidebar = 'log' | 'plantillas' | 'intercambios';

/**
 * .hud-sidebar (300px, box-sizing:border-box) menos su padding/borde
 * (2×0.9rem + 2×1px) y el padding-right de .hud-plantilla-scroll (0.2rem)
 * deja ~266px de ancho real de contenido — la Carta base mide 256px, así
 * que esta escala la deja casi al ancho completo del panel sin desbordar
 * ni dejar el hueco lateral que tenía el 0.7 pensado para el grid
 * multi-columna del viejo modal overlay (ver ESCALA_GRID_POR_DEFECTO en
 * MiClub.tsx).
 */
const ESCALA_MI_CLUB_SIDEBAR = 0.95;

interface PropsLateral {
  estado: EstadoRed;
  mensajeEstado: string | null;
  error: string | null;
  miJugadorId: string | null;
  enviarAccion: (accion: Accion) => void;
}

/**
 * "Plantillas" muestra `MiClub` en su modo inline (sin `onCerrar`) para el
 * jugador elegido en el selector — reemplaza al viejo modal overlay de "Mi
 * Club": ahora cualquier plantilla (propia o rival) se ve sin tapar el
 * tablero, compartiendo el mismo panel de 300px con el log vía tabs.
 */
export function HudLateral({
  estado,
  mensajeEstado,
  error,
  miJugadorId,
  enviarAccion,
}: PropsLateral) {
  const [tab, setTab] = useState<TabSidebar>('log');
  const [jugadorSeleccionadoId, setJugadorSeleccionadoId] = useState<string | null>(miJugadorId);
  const propuestasRecibidas = estado.intercambios.filter((p) => p.paraId === miJugadorId).length;

  const nombrePorJugador = Object.fromEntries(estado.jugadores.map((j) => [j.id, j.nombre]));
  const jugadorSeleccionado =
    estado.jugadores.find((j) => j.id === jugadorSeleccionadoId) ??
    estado.jugadores.find((j) => j.id === miJugadorId) ??
    estado.jugadores[0];

  return (
    <div className="hud-sidebar">
      <PanelEstado mensaje={mensajeEstado} error={error} />

      <div className="hud-sidebar-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'log'}
          className={`hud-sidebar-tab${tab === 'log' ? ' activa' : ''}`}
          onClick={() => setTab('log')}
        >
          Log
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'plantillas'}
          className={`hud-sidebar-tab${tab === 'plantillas' ? ' activa' : ''}`}
          onClick={() => setTab('plantillas')}
        >
          Plantillas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'intercambios'}
          className={`hud-sidebar-tab${tab === 'intercambios' ? ' activa' : ''}`}
          onClick={() => setTab('intercambios')}
        >
          Intercambios
          {propuestasRecibidas > 0 && (
            <span className="hud-sidebar-tab-badge">{propuestasRecibidas}</span>
          )}
        </button>
      </div>

      {tab === 'log' && <LogEventos eventos={estado.eventos} nombrePorJugador={nombrePorJugador} />}

      {tab === 'intercambios' && miJugadorId && (
        <div className="hud-plantilla-scroll">
          <PanelIntercambio estado={estado} miJugadorId={miJugadorId} enviarAccion={enviarAccion} />
        </div>
      )}

      {tab === 'plantillas' && (
        <div className="hud-plantillas">
          <div className="hud-selector-jugadores" role="tablist" aria-label="Elegir plantilla">
            {estado.jugadores.map((jugador) => (
              <button
                key={jugador.id}
                type="button"
                role="tab"
                aria-selected={jugador.id === jugadorSeleccionado?.id}
                className={`jugador seleccionable${
                  jugador.id === jugadorSeleccionado?.id ? ' seleccionado' : ''
                }`}
                onClick={() => setJugadorSeleccionadoId(jugador.id)}
              >
                <span className="avatar-mini">{jugador.nombre.charAt(0).toUpperCase()}</span>
                <span className="jugador-texto">
                  {jugador.nombre}
                  {jugador.id === miJugadorId ? ' (vos)' : ''}
                </span>
              </button>
            ))}
          </div>

          {jugadorSeleccionado && (
            <div className="hud-plantilla-scroll">
              <MiClub jugador={jugadorSeleccionado} escala={ESCALA_MI_CLUB_SIDEBAR} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
