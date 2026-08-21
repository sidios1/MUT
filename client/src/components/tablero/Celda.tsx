import { LIGAS_PRINCIPALES } from '@mut/shared';
import type { CeldaConfig, EstadoCelda } from '@mut/shared';
import { colorLiga } from '../../tablero/paletaLigas.js';
import { posicionGrid } from '../../tablero/geometriaTablero.js';
import { LogoLiga } from './LogoLiga.js';

interface Props {
  celda: CeldaConfig;
  estadoCelda: EstadoCelda;
}

const NOMBRE_ESQUINA: Partial<Record<CeldaConfig['tipo'], string>> = {
  go: 'GO',
  carcelVisita: 'Cárcel (Visita)',
  palcoDelClub: 'Palco del Club',
  irADescendido: 'Descendido',
};

const ES_ESQUINA = new Set(['go', 'carcelVisita', 'palcoDelClub', 'irADescendido']);

function nombreCelda(celda: CeldaConfig): string {
  switch (celda.tipo) {
    case 'restoDelMundo':
      return 'Resto del Mundo';
    case 'tecnicos':
      return 'Técnicos';
    case 'impuesto':
      return 'Impuesto';
    case 'prensaDeportiva':
      return 'Prensa Deportiva';
    case 'pausaDeHidratacion':
      return 'Hidratación';
    default:
      return NOMBRE_ESQUINA[celda.tipo] ?? '';
  }
}

/** Celda del tablero — presentacional, no toca `room` ni despacha acciones. */
export function Celda({ celda, estadoCelda }: Props) {
  const { fila, columna } = posicionGrid(celda.indice);
  const esEsquina = ES_ESQUINA.has(celda.tipo);
  const color =
    celda.tipo === 'liga' && celda.ligaId !== undefined
      ? colorLiga(celda.ligaId, LIGAS_PRINCIPALES)
      : undefined;

  return (
    <div
      className={`tablero-celda${esEsquina ? ' tablero-celda--esquina' : ''}${
        estadoCelda.ventanaRenegociacion ? ' tablero-celda--renegociable' : ''
      }`}
      style={{ gridRow: fila, gridColumn: columna }}
      title={estadoCelda.ventanaRenegociacion ? 'Ventana de renegociación abierta' : undefined}
    >
      {color && <div className="tablero-celda-franja" style={{ background: color }} />}
      {celda.tipo === 'liga' && celda.ligaId !== undefined && <LogoLiga ligaId={celda.ligaId} />}
      <span className="tablero-celda-nombre">
        {esEsquina ? NOMBRE_ESQUINA[celda.tipo] : nombreCelda(celda)}
      </span>
      {celda.precio !== undefined && <span className="tablero-celda-precio">${celda.precio}M</span>}
    </div>
  );
}
