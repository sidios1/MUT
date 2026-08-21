import { celdaEn } from '@mut/shared';
import type { Accion } from '@mut/shared';

interface Props {
  celdaIndex: number;
  esMiTurno: boolean;
  jugadorId: string;
  nombreJugadorEnTurno: string;
  enviarAccion: (accion: Accion) => void;
}

export function ModalDecisionCompra({
  celdaIndex,
  esMiTurno,
  jugadorId,
  nombreJugadorEnTurno,
  enviarAccion,
}: Props) {
  const celda = celdaEn(celdaIndex);
  return (
    <div className="hud-panel">
      <h3>Celda libre</h3>
      <p>Precio de lista: ${celda.precio}M</p>
      {esMiTurno ? (
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <button
            type="button"
            className="hud-boton"
            onClick={() => enviarAccion({ tipo: 'comprarSobre', jugadorId })}
          >
            Comprar
          </button>
          <button
            type="button"
            className="hud-boton-secundario"
            onClick={() => enviarAccion({ tipo: 'declinarYSubastar', jugadorId })}
          >
            Declinar y subastar
          </button>
        </div>
      ) : (
        <p className="pista">Esperando la decisión de {nombreJugadorEnTurno}...</p>
      )}
    </div>
  );
}
