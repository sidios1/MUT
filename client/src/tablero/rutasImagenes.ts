import type { EntradaMiClub } from '@mut/shared';

/**
 * Rutas locales bajo `/datos/imagenes/...` (servidas en dev por el plugin
 * `servirDatos` de vite.config.ts). Nunca usar `imagenJugadorUrl`/
 * `imagenCartaUrl`/`imagenUrl` del dataset — son URLs remotas del scrape
 * original (futmind.com), mismo criterio ya establecido en `paletaLigas.ts`
 * para `logoLigaUrl`: la ruta real se arma por id, no por un campo del JSON.
 */
export function fotoJugadorUrl(id: number): string {
  return `/datos/imagenes/jugadores/${id}.png`;
}

export function fotoTecnicoUrl(id: number): string {
  return `/datos/imagenes/tecnicos/${id}.png`;
}

/**
 * Igual criterio que `fotoJugadorUrl`/`logoLigaUrl`: nunca usar
 * `Club.imagenClaraUrl`/`imagenOscuraUrl` del dataset directo (son URLs
 * remotas de un CDN externo, mismo scrape original) — el archivo real ya
 * está bajado a `datos/imagenes/logos-club/{id}-clara.png` /
 * `{id}-oscura.png` (207 clubes × 2 variantes, verificado en disco).
 */
export function escudoClubUrl(id: number, tema: 'clara' | 'oscura' = 'clara'): string {
  return `/datos/imagenes/logos-club/${id}-${tema}.png`;
}

const MARCO_ORO = '/datos/imagenes/cartas-fondo/rare-oro.png';
const MARCO_PLATA = '/datos/imagenes/cartas-fondo/rare-plata.png';
/**
 * La referencia de diseño (Implementos.dc.html/INVENTARIO.md) nombra
 * `cartas-fondo/icon.png` para calidad Icon, pero ese archivo no existe en
 * `datos/imagenes/cartas-fondo/` — ahí solo están `rare-oro.png`,
 * `rare-plata.png` y `cards_bg_e_1_12_0.png`. Se usa este último como marco
 * Icon real; si en el futuro aparece un `icon.png` real en el dataset, este
 * es el único lugar que hay que tocar.
 */
const MARCO_ICON = '/datos/imagenes/cartas-fondo/cards_bg_e_1_12_0.png';

const CORTE_RATING_ORO = 75;

/** Marco de rareza: Icon > oro (rating >= 75) > plata. Técnicos: siempre oro. */
export function marcoCartaUrl(entrada: EntradaMiClub): string {
  if (entrada.tipo === 'tecnico') return MARCO_ORO;
  if (entrada.jugador.calidad === 'Icon') return MARCO_ICON;
  return entrada.jugador.rating >= CORTE_RATING_ORO ? MARCO_ORO : MARCO_PLATA;
}
