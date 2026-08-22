import type { JugadorEnPartida } from '@mut/shared';
import { Carta } from './Carta.js';

interface Props {
  jugador: JugadorEnPartida;
  /** Presente -> variante overlay con botón cerrar. Ausente -> inline de solo lectura. */
  onCerrar?: () => void;
  /** Escala de cada `Carta` en el grid — el caller la ajusta al ancho real de su contenedor. */
  escala?: number;
}

const ESCALA_GRID_POR_DEFECTO = 0.7;

export function MiClub({ jugador, onCerrar, escala = ESCALA_GRID_POR_DEFECTO }: Props) {
  const contenido = (
    <>
      <h3>Mi Club — {jugador.nombre}</h3>
      {jugador.miClub.length === 0 ? (
        <p className="pista">Todavía no hay cartas en el inventario.</p>
      ) : (
        <div className="mi-club-grid">
          {jugador.miClub.map((entrada) => {
            const clave =
              entrada.tipo === 'jugador'
                ? `jugador:${entrada.jugador.id}`
                : `tecnico:${entrada.tecnico.id}`;
            return <Carta key={clave} entrada={entrada} escala={escala} />;
          })}
        </div>
      )}
    </>
  );

  if (!onCerrar) {
    return <div className="mi-club-inline">{contenido}</div>;
  }

  return (
    <div className="hud-panel mi-club-overlay">
      {contenido}
      <button type="button" className="hud-boton-secundario" onClick={onCerrar}>
        Cerrar
      </button>
    </div>
  );
}
