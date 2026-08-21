import { LIGA_ID } from '@mut/shared';
import type { EntradaMiClub } from '@mut/shared';

/**
 * Mapeo fijo ligaId → archivo real en `datos/imagenes/logos-liga/` (servido
 * en dev vía el plugin `servirDatos` de vite.config.ts bajo `/datos/...`).
 * No se deriva del string `liga` del dataset (difiere entre archivos, ver
 * shared/src/types/jugador.ts) — join siempre por `ligaId`.
 */
const ARCHIVO_LOGO_POR_LIGA: Record<number, string> = {
  [LIGA_ID.MLS]: 'MLS.png',
  [LIGA_ID.ARABIA_SAUDITA]: 'Arabia-Saudita.png',
  [LIGA_ID.LIGA_PORTUGAL]: 'Liga-Portugal.png',
  [LIGA_ID.LIGUE_1]: 'Ligue-1.png',
  [LIGA_ID.BUNDESLIGA]: 'Bundesliga.png',
  [LIGA_ID.SERIE_A]: 'Serie-A.png',
  [LIGA_ID.LA_LIGA]: 'La-Liga.png',
  [LIGA_ID.PREMIER_LEAGUE]: 'Premier-League.png',
};

export function logoLigaUrl(ligaId: number): string | null {
  const archivo = ARCHIVO_LOGO_POR_LIGA[ligaId];
  return archivo ? `/datos/imagenes/logos-liga/${archivo}` : null;
}

/**
 * Paleta propia de 8 tonos (no la del mock de `Tablero.dc.html`, que no
 * corresponde a `ligaId` reales) — asignada por posición en
 * `LIGAS_PRINCIPALES`, así queda determinística sin mantener otra tabla.
 */
const COLORES_LIGA = [
  '#b8352a', // MLS
  '#e0b23a', // Arabia Saudita
  '#3fb6cf', // Liga Portugal
  '#3fa34d', // Ligue 1
  '#a3243f', // Bundesliga
  '#2b3f8f', // Serie A
  '#e08a3a', // La Liga
  '#8ea0b0', // Premier League
];

export function colorLiga(ligaId: number, ligasPrincipales: readonly number[]): string {
  const indice = ligasPrincipales.indexOf(ligaId);
  return COLORES_LIGA[indice >= 0 ? indice % COLORES_LIGA.length : 0] ?? '#8ea0b0';
}

/** Color de acento (flash/glow) para la apertura de sobre — ver Animaciones.dc.html. */
export const ACENTO_TECNICO = '#d4af37';
/** No coincide con ninguna de las 8 COLORES_LIGA ni con ACENTO_TECNICO. */
export const ACENTO_RESTO_DEL_MUNDO = '#8a5cf6';

export function acentoEntrada(entrada: EntradaMiClub, ligasPrincipales: readonly number[]): string {
  if (entrada.tipo === 'tecnico') return ACENTO_TECNICO;
  return entrada.origen.tipo === 'liga'
    ? colorLiga(entrada.origen.ligaId, ligasPrincipales)
    : ACENTO_RESTO_DEL_MUNDO;
}
