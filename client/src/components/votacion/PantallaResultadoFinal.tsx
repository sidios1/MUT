import type { EstadoRed } from '../../colyseus/estadoRed.js';

interface Props {
  estado: EstadoRed;
}

/**
 * `faseGlobal === 'finalizado'` — `estado.votacion` no se limpia al
 * terminar (ver `shared/src/types/game.ts`), así que esta pantalla puede
 * leer el detalle completo de las 12 categorías sin depender del recorte a
 * 3 eventos de `proyectarEstadoRed`.
 */
export function PantallaResultadoFinal({ estado }: Props) {
  const votacion = estado.votacion;
  const ganador = estado.jugadores.find((j) => j.id === votacion?.ganadorFinalId);

  const conteo: Record<string, number> = {};
  for (const categoria of votacion?.categorias ?? []) {
    if (categoria.ganadorId) conteo[categoria.ganadorId] = (conteo[categoria.ganadorId] ?? 0) + 1;
  }

  return (
    <div className="resultado-final-panel">
      <h2>{ganador ? `¡Ganó ${ganador.nombre}!` : 'Partida terminada'}</h2>

      <div className="votacion-marcador">
        {estado.ordenAsientos.map((id) => {
          const jugador = estado.jugadores.find((j) => j.id === id);
          return (
            <span key={id} className="votacion-marcador-item">
              {jugador?.nombre ?? id}: {conteo[id] ?? 0} categoría{conteo[id] === 1 ? '' : 's'}
            </span>
          );
        })}
      </div>

      {votacion && (
        <div className="resultado-final-categorias">
          {votacion.categorias.map((categoria) => {
            const jugadorGanador = estado.jugadores.find((j) => j.id === categoria.ganadorId);
            return (
              <div key={categoria.slot} className="resultado-final-fila">
                <span className="resultado-final-slot">{categoria.slot}</span>
                <span>{jugadorGanador ? jugadorGanador.nombre : '— sin ganador —'}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
