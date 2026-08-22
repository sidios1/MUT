import { createPortal } from 'react-dom';
import type { EntradaMiClub } from '@mut/shared';
import { acentoEntrada } from '../../tablero/paletaLigas.js';
import { AperturaSobre } from './AperturaSobre.js';

interface Props {
  colasPorJugador: Record<string, EntradaMiClub[]>;
  nombrePorJugador: Record<string, string>;
  miJugadorId: string | null;
  ligasPrincipales: readonly number[];
  onTerminada: (jugadorId: string) => void;
}

function claveEntrada(entrada: EntradaMiClub): string {
  return entrada.tipo === 'jugador'
    ? `jugador:${entrada.jugador.id}`
    : `tecnico:${entrada.tecnico.id}`;
}

/**
 * "Todos ven todo": cualquier jugador que abre un sobre se anima en vivo
 * para TODOS los clientes conectados, no solo para quien lo abrió (así lo
 * decidió el usuario) — por eso esto renderiza un carril por cada jugador
 * con una cola no vacía, no solo el del jugador local. Cada carril procesa
 * su propia cola en serie (solo el frente); `RevelacionesActivas` no muta
 * `colasPorJugador` — eso vive en PantallaTablero.tsx, el único dueño del
 * estado.
 */
export function RevelacionesActivas({
  colasPorJugador,
  nombrePorJugador,
  miJugadorId,
  ligasPrincipales,
  onTerminada,
}: Props) {
  const jugadoresActivos = Object.keys(colasPorJugador).filter(
    (jugadorId) => (colasPorJugador[jugadorId]?.length ?? 0) > 0,
  );
  if (jugadoresActivos.length === 0) return null;

  const escala = jugadoresActivos.length > 1 ? 0.55 : 1;

  // Portal directo a <body>: .sobre-carriles es position:fixed y necesita
  // centrarse contra el viewport real. Si quedara anidado bajo el tablero,
  // cualquier ancestro con transform/filter/perspective (varios ya existen
  // más abajo en este mismo subárbol, ej. .sobre-carta-envoltorio con
  // perspective) redefiniría su containing block y rompería el centrado —
  // el portal lo saca de ese árbol por completo, sin depender de que ningún
  // ancestro futuro se mantenga "limpio" de esas propiedades.
  return createPortal(
    <div className="sobre-carriles">
      {jugadoresActivos.map((jugadorId) => {
        const cola = colasPorJugador[jugadorId] ?? [];
        const entrada = cola[0];
        if (!entrada) return null;
        return (
          <div className="sobre-carril" key={jugadorId}>
            <span className="sobre-carril-nombre">{nombrePorJugador[jugadorId] ?? jugadorId}</span>
            <AperturaSobre
              key={claveEntrada(entrada)}
              entrada={entrada}
              acento={acentoEntrada(entrada, ligasPrincipales)}
              escala={escala}
              destacado={jugadorId === miJugadorId}
              onTerminada={() => onTerminada(jugadorId)}
            />
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
