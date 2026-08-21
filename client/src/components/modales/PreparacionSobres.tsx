import { useState } from 'react';
import { FORMACION_POSICIONES, LIGAS_PRINCIPALES } from '@mut/shared';
import type { Accion, PosicionFormacion } from '@mut/shared';
import type { EstadoRed } from '../../colyseus/estadoRed.js';
import { SOBRES_INICIALES_POR_JUGADOR_CLIENTE } from '../../config/constantes.js';
import { colorLiga, logoLigaUrl } from '../../tablero/paletaLigas.js';
import { MiClub } from '../sobres/MiClub.js';

interface Props {
  estado: EstadoRed;
  miJugadorId: string;
  enviarAccion: (accion: Accion) => void;
  /** Cierto mientras la cola de revelaciones del jugador local no está vacía. */
  bloqueado: boolean;
}

/**
 * Reemplaza al PlaceholderPreparacion.tsx de Fase 4. `abrirSobreInicial`
 * exige elegir liga Y posición ANTES de enviar la acción (a diferencia del
 * flujo de tablero, que separa el pago de la elección de posición en 2
 * pasos de servidor) — por eso el picker de 2 pasos vive enteramente en
 * estado local, mismo patrón que ModalEleccionCarta.tsx.
 */
export function PreparacionSobres({ estado, miJugadorId, enviarAccion, bloqueado }: Props) {
  const [ligaId, setLigaId] = useState<number | null>(null);
  const [posicion, setPosicion] = useState<PosicionFormacion | null>(null);

  const jugador = estado.jugadores.find((j) => j.id === miJugadorId);
  const abiertos = estado.preparacion?.sobresAbiertosPorJugador[miJugadorId] ?? 0;
  const yaTermine = abiertos >= SOBRES_INICIALES_POR_JUGADOR_CLIENTE;

  const abrirSobre = (): void => {
    if (ligaId === null || posicion === null) return;
    enviarAccion({ tipo: 'abrirSobreInicial', jugadorId: miJugadorId, ligaId, posicion });
    setLigaId(null);
    setPosicion(null);
  };

  return (
    <div className="hud-panel preparacion-sobres">
      <h3>
        Sobres iniciales ({abiertos}/{SOBRES_INICIALES_POR_JUGADOR_CLIENTE})
      </h3>

      {yaTermine ? (
        <p className="pista">Ya abriste tus sobres — esperando a los demás jugadores...</p>
      ) : (
        <>
          <p>1. Elegí la liga:</p>
          <div className="preparacion-ligas">
            {LIGAS_PRINCIPALES.map((id) => {
              const logo = logoLigaUrl(id);
              return (
                <button
                  key={id}
                  type="button"
                  className={`hud-boton-secundario${ligaId === id ? ' preparacion-seleccionada' : ''}`}
                  style={{ borderColor: colorLiga(id, LIGAS_PRINCIPALES) }}
                  disabled={bloqueado}
                  onClick={() => setLigaId(id)}
                >
                  {logo && <img src={logo} alt="" />}
                </button>
              );
            })}
          </div>

          <p>2. Elegí la posición:</p>
          <div className="preparacion-posiciones">
            {FORMACION_POSICIONES.map((pos) => (
              <button
                key={pos}
                type="button"
                className={`hud-boton-secundario${posicion === pos ? ' preparacion-seleccionada' : ''}`}
                disabled={bloqueado}
                onClick={() => setPosicion(pos)}
              >
                {pos}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="hud-boton"
            disabled={bloqueado || ligaId === null || posicion === null}
            onClick={abrirSobre}
          >
            Abrir sobre
          </button>
          {bloqueado && <p className="pista">Esperando a que termine tu revelación...</p>}
        </>
      )}

      {jugador && <MiClub jugador={jugador} />}
    </div>
  );
}
