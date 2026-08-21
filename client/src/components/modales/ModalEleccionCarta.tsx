import { useState } from 'react';
import type { Accion, EntradaMiClub, JugadorEnPartida } from '@mut/shared';

interface Props {
  carta: number;
  esMiTurno: boolean;
  jugadorId: string;
  jugadores: JugadorEnPartida[];
  enviarAccion: (accion: Accion) => void;
}

function esEntradaJugador(
  entrada: EntradaMiClub,
): entrada is Extract<EntradaMiClub, { tipo: 'jugador' }> {
  return entrada.tipo === 'jugador';
}

export function ModalEleccionCarta({
  carta,
  esMiTurno,
  jugadorId,
  jugadores,
  enviarAccion,
}: Props) {
  const [rivalId, setRivalId] = useState<string | null>(null);

  if (!esMiTurno) {
    return (
      <div className="hud-panel">
        <p className="pista">Esperando una elección de carta de Prensa Deportiva...</p>
      </div>
    );
  }

  const declinar = (): void => enviarAccion({ tipo: 'declinarEleccionCarta', jugadorId });

  if (carta === 13) {
    return (
      <div className="hud-panel">
        <h3>Doble fichaje</h3>
        <p>Comprá 2 sobres gratis de la liga de esta celda.</p>
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <button
            type="button"
            className="hud-boton"
            onClick={() => enviarAccion({ tipo: 'activarDobleFichaje', jugadorId })}
          >
            Activar
          </button>
          <button type="button" className="hud-boton-secundario" onClick={declinar}>
            Declinar
          </button>
        </div>
      </div>
    );
  }

  if (carta === 8) {
    const rivales = jugadores.filter((j) => j.id !== jugadorId && j.miClub.some(esEntradaJugador));
    const rival = rivales.find((r) => r.id === rivalId) ?? null;
    return (
      <div className="hud-panel">
        <h3>Fichaje sorpresa</h3>
        {!rival ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <p>Elegí de qué rival robar un jugador:</p>
            {rivales.map((r) => (
              <button
                key={r.id}
                type="button"
                className="hud-boton-secundario"
                onClick={() => setRivalId(r.id)}
              >
                {r.nombre}
              </button>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <p>Elegí qué jugador robarle a {rival.nombre}:</p>
            {rival.miClub.filter(esEntradaJugador).map((entrada) => (
              <button
                key={entrada.jugador.id}
                type="button"
                className="hud-boton-secundario"
                onClick={() =>
                  enviarAccion({
                    tipo: 'elegirRoboJugador',
                    jugadorId,
                    rivalId: rival.id,
                    jugadorObjetivoId: entrada.jugador.id,
                  })
                }
              >
                {entrada.jugador.nombreCompleto} ({entrada.posicionElegida})
              </button>
            ))}
          </div>
        )}
        <button type="button" className="hud-boton-secundario" onClick={declinar}>
          Declinar
        </button>
      </div>
    );
  }

  // carta === 16 — Cambio de agente.
  const miClub = jugadores.find((j) => j.id === jugadorId)?.miClub ?? [];
  return (
    <div className="hud-panel">
      <h3>Cambio de agente</h3>
      <p>Elegí qué jugador cambiar por un sobre nuevo de la misma liga:</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
        {miClub.filter(esEntradaJugador).map((entrada) => (
          <button
            key={entrada.jugador.id}
            type="button"
            className="hud-boton-secundario"
            onClick={() =>
              enviarAccion({
                tipo: 'elegirCambioDeAgente',
                jugadorId,
                jugadorObjetivoId: entrada.jugador.id,
              })
            }
          >
            {entrada.jugador.nombreCompleto} ({entrada.posicionElegida})
          </button>
        ))}
      </div>
      <button type="button" className="hud-boton-secundario" onClick={declinar}>
        Declinar
      </button>
    </div>
  );
}
