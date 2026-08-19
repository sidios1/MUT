export interface Jugador {
  id: number;
  assetId: number;
  nombre: string;
  apellido: string;
  nombreCompleto: string;
  rating: number;
  /**
   * Vocabulario observado en el dataset: CAM, ST, LW, RW, GK, CM, CB, RB,
   * RM, LB, CDM, LM. No se restringe a un union type: el dato crudo puede
   * venir vacío, y eso es justamente uno de los casos que reporta
   * validate-data.ts.
   */
  posicion: string;
  posicionesPosibles: string[];
  ligaId: number;
  /**
   * El nombre de liga para un mismo ligaId difiere entre archivos (ej.
   * ligaId 31 = "Serie A Enilive" acá vs "Serie A TIM" en clubes/tecnicos).
   * Cualquier join entre datasets debe hacerse por ligaId, nunca por liga.
   */
  liga: string;
  nacionId: number;
  nacion: string;
  clubId: number;
  club: string | null;
  /** Campo crudo del scrape sin significado documentado; valores observados: 1 | 12. */
  rareflag: number;
  /** Solo existen estos 2 valores en el dataset actual (sin bronze/silver). */
  calidad: 'Icon' | 'Rare';
  skillMoves: number;
  pieMalo: number;
  pieBueno: number;
  precioConsola: number;
  precioPc: number;
  year: number;
  imagenJugadorUrl: string;
  imagenCartaUrl: string;
}

/**
 * Vocabulario de posiciones observado en el dataset — para tests/fixtures,
 * no forma parte de la forma estructural de Jugador.
 */
export const POSICIONES_CONOCIDAS = [
  'CAM',
  'ST',
  'LW',
  'RW',
  'GK',
  'CM',
  'CB',
  'RB',
  'RM',
  'LB',
  'CDM',
  'LM',
] as const;
