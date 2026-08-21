import type { EntradaMiClub } from '@mut/shared';
import { fotoJugadorUrl, fotoTecnicoUrl, marcoCartaUrl } from '../../tablero/rutasImagenes.js';

interface Props {
  entrada: EntradaMiClub;
  /** Estado cerrado de la animación de apertura: solo el marco, sin foto/texto. */
  bocaAbajo?: boolean;
  escala?: number;
  destacado?: boolean;
}

/**
 * Geometría extraída de Implementos.dc.html (referencia visual, no
 * copiable): carta 256x358, foto left:18% top:12% width:64% height:52%,
 * badge left:17%/17% top:22%/22.5% (jugador/técnico), nombre top:66.5%,
 * pie top:76%.
 */
export function Carta({ entrada, bocaAbajo = false, escala = 1, destacado = false }: Props) {
  const esTecnico = entrada.tipo === 'tecnico';
  const marco = marcoCartaUrl(entrada);
  const foto = esTecnico ? fotoTecnicoUrl(entrada.tecnico.id) : fotoJugadorUrl(entrada.jugador.id);
  const nombre = esTecnico ? entrada.tecnico.nombreCompleto : entrada.jugador.apellido;
  const pie = esTecnico ? entrada.tecnico.club : (entrada.jugador.club ?? '');
  const valorBadge = esTecnico ? 'DT' : entrada.jugador.rating;
  const etiquetaBadge = esTecnico ? 'TÉCNICO' : entrada.posicionElegida;

  return (
    <div
      className={`carta-mut${destacado ? ' carta-mut--destacado' : ''}`}
      style={{ transform: escala !== 1 ? `scale(${escala})` : undefined }}
    >
      <img className="carta-mut-marco" src={marco} alt="" />
      {!bocaAbajo && (
        <>
          <img className="carta-mut-foto" src={foto} alt="" loading="lazy" />
          <div className={`carta-mut-badge${esTecnico ? ' carta-mut-badge--tecnico' : ''}`}>
            <span className="carta-mut-badge-valor">{valorBadge}</span>
            <span className="carta-mut-badge-etiqueta">{etiquetaBadge}</span>
          </div>
          <div className="carta-mut-nombre">{nombre}</div>
          {pie && <div className="carta-mut-pie">{pie}</div>}
        </>
      )}
    </div>
  );
}
