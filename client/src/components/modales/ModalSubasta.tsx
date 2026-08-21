import { useState } from 'react';
import type { Accion, EstadoSubasta } from '@mut/shared';

interface Props {
  subasta: EstadoSubasta;
  nombrePorJugador: Record<string, string>;
  miJugadorId: string | null;
  enviarAccion: (accion: Accion) => void;
}

export function ModalSubasta({ subasta, nombrePorJugador, miJugadorId, enviarAccion }: Props) {
  const minimo = subasta.ofertaActual === 0 ? 10 : subasta.ofertaActual + 10;
  const [monto, setMonto] = useState(minimo);
  const turnoActualId = subasta.ordenParticipantes[subasta.indiceTurnoActual];
  const esMiTurnoSubasta = turnoActualId !== undefined && turnoActualId === miJugadorId;

  return (
    <div className="hud-panel">
      <h3>Subasta en curso</h3>
      <p>
        Oferta actual: ${subasta.ofertaActual}M
        {subasta.jugadorConMejorOferta &&
          ` (${nombrePorJugador[subasta.jugadorConMejorOferta] ?? subasta.jugadorConMejorOferta})`}
      </p>
      {esMiTurnoSubasta && miJugadorId ? (
        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
          <input
            type="number"
            min={minimo}
            value={monto}
            onChange={(e) => setMonto(Number(e.target.value))}
          />
          <button
            type="button"
            className="hud-boton"
            onClick={() => enviarAccion({ tipo: 'ofertarSubasta', jugadorId: miJugadorId, monto })}
          >
            Ofertar
          </button>
          <button
            type="button"
            className="hud-boton-secundario"
            onClick={() => enviarAccion({ tipo: 'pasarSubasta', jugadorId: miJugadorId })}
          >
            Pasar
          </button>
        </div>
      ) : (
        <p className="pista">
          Esperando la oferta de{' '}
          {turnoActualId ? (nombrePorJugador[turnoActualId] ?? turnoActualId) : '...'}
        </p>
      )}
    </div>
  );
}
