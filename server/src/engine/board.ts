/**
 * Re-export puro: el dato estático de las 40 celdas y sus funciones/
 * constantes viven en `@mut/shared` (ver shared/src/data/board.ts) porque
 * el cliente también las necesita y no puede depender de `@mut/server`.
 * Este archivo existe solo para no romper los imports internos del motor
 * (`from './board.js'` en cartasPrensa.ts, compras.ts, subastas.ts,
 * turnos.ts, descendido.ts).
 */
export {
  CELDAS,
  celdaEn,
  celdasDeLiga,
  esCeldaMasCaraDeLiga,
  PRECIO_GO,
  MULTA_DOPING,
  MULTA_APUESTAS,
  MULTA_DESCENSO,
  PRECIO_INICIAL_SUBASTA,
  INCREMENTO_MINIMO_SUBASTA,
} from '@mut/shared';
