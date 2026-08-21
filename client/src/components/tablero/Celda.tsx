import { LIGAS_PRINCIPALES } from '@mut/shared';
import type { CeldaConfig, EstadoCelda } from '@mut/shared';
import { colorLiga } from '../../tablero/paletaLigas.js';
import { colorTextoContraste } from '../../tablero/contrasteTexto.js';
import { posicionGrid } from '../../tablero/geometriaTablero.js';
import { bordeCelda } from '../../tablero/bordeCelda.js';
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
/** Celdas con franja/badge de color en el borde interior (llevan precio adentro). */
const TIPOS_FRANJA = new Set(['liga', 'restoDelMundo', 'tecnicos']);
/** Celdas "evento": fondo degradado teñido, sin franja/badge. */
const TIPOS_EVENTO = new Set(['prensaDeportiva', 'pausaDeHidratacion', 'impuesto']);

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
  const esFranja = TIPOS_FRANJA.has(celda.tipo);
  const esEvento = TIPOS_EVENTO.has(celda.tipo);
  const borde = esEsquina ? null : bordeCelda({ fila, columna });

  const colorLigaCelda =
    celda.tipo === 'liga' && celda.ligaId !== undefined
      ? colorLiga(celda.ligaId, LIGAS_PRINCIPALES)
      : undefined;
  const colorTextoLiga = colorLigaCelda ? colorTextoContraste(colorLigaCelda) : undefined;

  const clases = [
    'tablero-celda',
    esEsquina && 'tablero-celda--esquina',
    borde && `tablero-celda--borde-${borde}`,
    esFranja && 'tablero-celda--franja',
    esEvento && 'tablero-celda--evento',
    `tablero-celda--tipo-${celda.tipo}`,
    estadoCelda.ventanaRenegociacion && 'tablero-celda--renegociable',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={clases}
      style={{ gridRow: fila, gridColumn: columna }}
      title={estadoCelda.ventanaRenegociacion ? 'Ventana de renegociación abierta' : undefined}
    >
      {esEsquina && (celda.tipo === 'palcoDelClub' || celda.tipo === 'irADescendido') && (
        <div className="tablero-celda-icono-diamante" />
      )}
      {esEsquina && celda.tipo === 'go' && <div className="tablero-celda-icono-triangulo" />}
      {esEsquina && celda.tipo === 'carcelVisita' && (
        <div className="tablero-celda-icono-ticket">
          <span />
          <span />
          <span />
        </div>
      )}

      {esFranja && (
        <div
          className="tablero-celda-franja"
          style={colorLigaCelda ? { background: colorLigaCelda } : undefined}
        >
          {celda.precio !== undefined && (
            <span
              className="tablero-celda-precio-franja"
              style={colorTextoLiga ? { color: colorTextoLiga } : undefined}
            >
              ${celda.precio}M
            </span>
          )}
        </div>
      )}

      {celda.tipo === 'liga' && celda.ligaId !== undefined && <LogoLiga ligaId={celda.ligaId} />}

      {esFranja && (
        <div
          className="tablero-celda-divisor"
          style={colorLigaCelda ? { background: colorLigaCelda } : undefined}
        />
      )}

      {esEvento && <div className="tablero-celda-divisor" />}

      <span className="tablero-celda-nombre">
        {esEsquina ? NOMBRE_ESQUINA[celda.tipo] : nombreCelda(celda)}
      </span>

      {celda.tipo === 'prensaDeportiva' && <div className="tablero-celda-divisor" />}

      {celda.tipo === 'impuesto' && celda.precio !== undefined && (
        <span className="tablero-celda-precio-monto">${celda.precio}M</span>
      )}
    </div>
  );
}
