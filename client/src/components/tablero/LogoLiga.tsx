import { logoLigaUrl } from '../../tablero/paletaLigas.js';

interface Props {
  ligaId: number;
}

export function LogoLiga({ ligaId }: Props) {
  const url = logoLigaUrl(ligaId);
  if (!url) return null;
  return <img className="tablero-celda-logo" src={url} alt="" />;
}
