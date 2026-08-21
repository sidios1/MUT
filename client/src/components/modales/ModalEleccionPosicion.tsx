import { FORMACION_POSICIONES } from '@mut/shared';
import type { Accion } from '@mut/shared';

interface Props {
  esMiTurno: boolean;
  jugadorId: string;
  sobresPendientes: number;
  enviarAccion: (accion: Accion) => void;
}

export function ModalEleccionPosicion({
  esMiTurno,
  jugadorId,
  sobresPendientes,
  enviarAccion,
}: Props) {
  return (
    <div className="hud-panel">
      <h3>
        Elegí la posición del sobre{sobresPendientes > 1 ? ` (${sobresPendientes} restantes)` : ''}
      </h3>
      {esMiTurno ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
          {FORMACION_POSICIONES.map((posicion) => (
            <button
              key={posicion}
              type="button"
              className="hud-boton"
              onClick={() => enviarAccion({ tipo: 'elegirPosicionSobre', jugadorId, posicion })}
            >
              {posicion}
            </button>
          ))}
        </div>
      ) : (
        <p className="pista">Esperando que se elija la posición...</p>
      )}
    </div>
  );
}
