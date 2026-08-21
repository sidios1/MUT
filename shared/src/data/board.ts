import { LIGA_ID, type CeldaConfig } from '../types/game.js';

/** Pago de "Nueva Temporada" al pasar o caer en la celda GO (sección 2). */
export const PRECIO_GO = 100;
/** Multas de las 2 celdas de impuesto (sección 2), alimentan el Palco del Club. */
export const MULTA_DOPING = 100;
export const MULTA_APUESTAS = 50;
/** Multa para salir de Descendido pagando (sección 5). */
export const MULTA_DESCENSO = 25;
/** Precio de la subasta libre y su incremento mínimo (sección 3). */
export const PRECIO_INICIAL_SUBASTA = 10;
export const INCREMENTO_MINIMO_SUBASTA = 10;

function celdaLiga(
  indice: number,
  ligaId: number,
  precio: number,
  esMasCaraDeLiga = false,
): CeldaConfig {
  return { indice, tipo: 'liga', ligaId, precio, esMasCaraDeLiga };
}

function celdaRestoDelMundo(indice: number): CeldaConfig {
  return { indice, tipo: 'restoDelMundo', precio: 100 };
}

function celdaTecnicos(indice: number): CeldaConfig {
  return { indice, tipo: 'tecnicos', precio: 20 };
}

/**
 * 40 celdas en el orden clásico de Monopoly, reskineado (sección 2 del
 * reglamento: "40 celdas en el orden clásico de Monopoly"). Los conteos por
 * categoría (22 liga / 4 Resto del Mundo / 2 Técnicos / 3 Prensa Deportiva /
 * 3 Pausa de Hidratación / 2 impuesto / 4 esquinas) calzan exacto con el
 * layout clásico de EE.UU., así que se usan esos índices reales.
 *
 * Vive en `@mut/shared` (no en `server/src/engine`) porque tanto el motor
 * como el cliente necesitan el dato real de celdas/precios — el cliente no
 * puede depender de `@mut/server` (ver CLAUDE.md).
 */
export const CELDAS: readonly CeldaConfig[] = [
  { indice: 0, tipo: 'go' },
  celdaLiga(1, LIGA_ID.MLS, 10),
  { indice: 2, tipo: 'pausaDeHidratacion' },
  celdaLiga(3, LIGA_ID.MLS, 20, true),
  { indice: 4, tipo: 'impuesto', precio: MULTA_DOPING },
  celdaRestoDelMundo(5),
  celdaLiga(6, LIGA_ID.ARABIA_SAUDITA, 30),
  { indice: 7, tipo: 'prensaDeportiva' },
  celdaLiga(8, LIGA_ID.ARABIA_SAUDITA, 30),
  celdaLiga(9, LIGA_ID.ARABIA_SAUDITA, 45, true),
  { indice: 10, tipo: 'carcelVisita' },
  celdaLiga(11, LIGA_ID.LIGA_PORTUGAL, 55),
  celdaTecnicos(12),
  celdaLiga(13, LIGA_ID.LIGA_PORTUGAL, 55),
  celdaLiga(14, LIGA_ID.LIGA_PORTUGAL, 65, true),
  celdaRestoDelMundo(15),
  celdaLiga(16, LIGA_ID.LIGUE_1, 75),
  { indice: 17, tipo: 'pausaDeHidratacion' },
  celdaLiga(18, LIGA_ID.LIGUE_1, 75),
  celdaLiga(19, LIGA_ID.LIGUE_1, 90, true),
  { indice: 20, tipo: 'palcoDelClub' },
  celdaLiga(21, LIGA_ID.BUNDESLIGA, 100),
  { indice: 22, tipo: 'prensaDeportiva' },
  celdaLiga(23, LIGA_ID.BUNDESLIGA, 100),
  celdaLiga(24, LIGA_ID.BUNDESLIGA, 110, true),
  celdaRestoDelMundo(25),
  celdaLiga(26, LIGA_ID.SERIE_A, 120),
  celdaLiga(27, LIGA_ID.SERIE_A, 120),
  celdaTecnicos(28),
  celdaLiga(29, LIGA_ID.SERIE_A, 135, true),
  { indice: 30, tipo: 'irADescendido' },
  celdaLiga(31, LIGA_ID.LA_LIGA, 145),
  celdaLiga(32, LIGA_ID.LA_LIGA, 145),
  { indice: 33, tipo: 'pausaDeHidratacion' },
  celdaLiga(34, LIGA_ID.LA_LIGA, 155, true),
  celdaRestoDelMundo(35),
  { indice: 36, tipo: 'prensaDeportiva' },
  { indice: 37, tipo: 'impuesto', precio: MULTA_APUESTAS },
  celdaLiga(38, LIGA_ID.PREMIER_LEAGUE, 170),
  celdaLiga(39, LIGA_ID.PREMIER_LEAGUE, 200, true),
];

export function celdaEn(indice: number): CeldaConfig {
  const celda = CELDAS[((indice % CELDAS.length) + CELDAS.length) % CELDAS.length];
  if (!celda) {
    throw new Error(`Índice de celda fuera de rango: ${indice}`);
  }
  return celda;
}

export function celdasDeLiga(ligaId: number): CeldaConfig[] {
  return CELDAS.filter((celda) => celda.tipo === 'liga' && celda.ligaId === ligaId);
}

export function esCeldaMasCaraDeLiga(indice: number): boolean {
  return celdaEn(indice).esMasCaraDeLiga === true;
}
