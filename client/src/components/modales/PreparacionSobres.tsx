import type { Accion, EntradaMiClub } from '@mut/shared';
import type { EstadoRed } from '../../colyseus/estadoRed.js';
import { SOBRES_INICIALES_POR_JUGADOR_CLIENTE } from '../../config/constantes.js';
import { fotoJugadorUrl, fotoTecnicoUrl, marcoCartaUrl } from '../../tablero/rutasImagenes.js';

interface Props {
  estado: EstadoRed;
  miJugadorId: string;
  enviarAccion: (accion: Accion) => void;
  /** Cierto mientras la cola de revelaciones del jugador local no está vacía. */
  bloqueado: boolean;
}

/**
 * Miniatura de slot (marco + foto, sin nombre/badge — ilegibles a este
 * tamaño). No reusa `Carta` porque su geometría está pensada para 256×358px
 * fijos vía `transform: scale()`, lo que reserva ese layout box completo
 * dentro de una fila flex de 6 slots; acá el marco/foto se posicionan por
 * porcentaje (misma proporción que `Carta`) directo sobre el tamaño real
 * del slot, sin necesidad de recortar overflow.
 */
function MiniaturaSlot({ entrada }: { entrada: EntradaMiClub }) {
  const esTecnico = entrada.tipo === 'tecnico';
  const marco = marcoCartaUrl(entrada);
  const foto = esTecnico ? fotoTecnicoUrl(entrada.tecnico.id) : fotoJugadorUrl(entrada.jugador.id);
  return (
    <div className="mercado-slot-miniatura">
      <img className="mercado-slot-miniatura-marco" src={marco} alt="" />
      <img className="mercado-slot-miniatura-foto" src={foto} alt="" loading="lazy" />
    </div>
  );
}

/**
 * "Galería" de sobres iniciales: todos los conectados ven la misma grilla
 * de 6 slots por jugador (en orden de asiento) — un slot se pinta con
 * `MiniaturaSlot` en cuanto aparece en `miClub` (mismo dato que ya alimenta
 * `RevelacionesActivas`, así que la animación de apertura y el slot final
 * quedan consistentes sin estado propio acá). Los 6 sobres son 100%
 * aleatorios (liga y posición las sortea el servidor, sección 1 del
 * reglamento) y sin gateo de turno — cada jugador abre los suyos cuando
 * quiere, en paralelo con los demás, sin bloquear ni esperar; el tablero
 * arranca recién cuando todos completaron los suyos (`preparacion.ts`).
 */
export function PreparacionSobres({ estado, miJugadorId, enviarAccion, bloqueado }: Props) {
  const miJugador = estado.jugadores.find((j) => j.id === miJugadorId);
  const misAbiertos = miJugador?.miClub.length ?? 0;
  const yaTermine = misAbiertos >= SOBRES_INICIALES_POR_JUGADOR_CLIENTE;

  const abrirSobre = (): void => {
    enviarAccion({ tipo: 'abrirSobreInicial', jugadorId: miJugadorId });
  };

  return (
    <div className="hud-panel preparacion-mercado">
      <h3>Sobres iniciales</h3>

      <div className="mercado-jugadores">
        {estado.ordenAsientos.map((jugadorId) => {
          const jugador = estado.jugadores.find((j) => j.id === jugadorId);
          if (!jugador) return null;
          const esMiFila = jugadorId === miJugadorId;
          return (
            <div key={jugadorId} className={`mercado-fila${esMiFila ? ' mercado-fila--propia' : ''}`}>
              <span className="mercado-fila-nombre">
                {jugador.nombre}
                {esMiFila ? ' (vos)' : ''}
              </span>
              <div className="mercado-slots">
                {Array.from({ length: SOBRES_INICIALES_POR_JUGADOR_CLIENTE }, (_, i) => {
                  const entrada = jugador.miClub[i];
                  return (
                    <div
                      key={i}
                      className={`mercado-slot${entrada ? ' mercado-slot--abierto' : ' mercado-slot--cerrado'}`}
                    >
                      {entrada ? (
                        <MiniaturaSlot entrada={entrada} />
                      ) : (
                        <span className="mercado-slot-numero">{i + 1}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {yaTermine ? (
        <p className="pista">Ya abriste tus 6 sobres — esperando a los demás jugadores...</p>
      ) : (
        <div className="mercado-picker">
          <button type="button" className="hud-boton" disabled={bloqueado} onClick={abrirSobre}>
            Abrir sobre
          </button>
          {bloqueado && <p className="pista">Esperando a que termine tu revelación...</p>}
        </div>
      )}
    </div>
  );
}
