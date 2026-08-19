import type { Jugador, PosicionFormacion, Tecnico } from '@mut/shared';
import { FORMACION_POSICIONES } from '@mut/shared';
import { indiceUniforme, type Rng } from './rng.js';

const FORMACION_SET = new Set<string>(FORMACION_POSICIONES);

/** Todas las posiciones (principal + posibles) que tiene el jugador. */
function todasLasPosiciones(jugador: Jugador): string[] {
  return [jugador.posicion, ...jugador.posicionesPosibles];
}

/**
 * Filtro de elegibilidad (sección 3): un jugador solo puede salir en un
 * sobre si su posición principal o secundaria coincide con alguna de las 9
 * de la formación 4-3-3. Un jugador con únicamente CDM/LM/RM nunca aparece
 * en ningún pool.
 */
export function esPosicionElegible(jugador: Jugador): boolean {
  return todasLasPosiciones(jugador).some((p) => FORMACION_SET.has(p));
}

/** El jugador tiene `posicion` (una de las 9 de formación) como principal o secundaria. */
export function tienePosicion(jugador: Jugador, posicion: PosicionFormacion): boolean {
  return todasLasPosiciones(jugador).includes(posicion);
}

/**
 * Primera posición elegible del jugador (prioriza `posicion`, luego el
 * orden de `posicionesPosibles`) — usada cuando no hay elección explícita
 * de posición por parte del comprador (p.ej. Resto del Mundo).
 */
export function primeraPosicionElegible(jugador: Jugador): PosicionFormacion {
  const candidata = todasLasPosiciones(jugador).find((p) => FORMACION_SET.has(p));
  if (!candidata) {
    throw new Error(`Jugador ${jugador.id} no es elegible para ninguna posición de formación`);
  }
  return candidata as PosicionFormacion;
}

export function poolLigaPosicion(
  jugadores: readonly Jugador[],
  extraidos: ReadonlySet<number>,
  ligaId: number,
  posicion: PosicionFormacion,
): Jugador[] {
  return jugadores.filter(
    (j) => j.ligaId === ligaId && !extraidos.has(j.id) && tienePosicion(j, posicion),
  );
}

export function poolRestoDelMundo(
  jugadores: readonly Jugador[],
  extraidos: ReadonlySet<number>,
  ligasPrincipales: readonly number[],
): Jugador[] {
  const principales = new Set(ligasPrincipales);
  return jugadores.filter(
    (j) => !principales.has(j.ligaId) && !extraidos.has(j.id) && esPosicionElegible(j),
  );
}

export function poolTecnicos(
  tecnicos: readonly Tecnico[],
  extraidos: ReadonlySet<number>,
): Tecnico[] {
  return tecnicos.filter((t) => !extraidos.has(t.id));
}

export function marcarJugadorExtraido(extraidos: Set<number>, id: number): void {
  extraidos.add(id);
}

export function marcarTecnicoExtraido(extraidos: Set<number>, id: number): void {
  extraidos.add(id);
}

/** Contexto de tier: la celda regular de liga, la más cara de su liga, o Resto del Mundo. */
export type ContextoTier = 'ligaRegular' | 'ligaMasCara' | 'restoDelMundo';

interface BandaTier {
  /** Percentil de corte entre Malo y Normal. */
  corte1: number;
  /** Percentil de corte entre Normal y Raro. */
  corte2: number;
  probMalo: number;
  probNormal: number;
  probRaro: number;
}

/**
 * Sección 3.2: cortes de percentil fijos por contexto (0-25/25-75/75-100 en
 * liga, 0-40/40-60/60-100 en Resto del Mundo); la celda más cara de cada
 * liga usa los MISMOS cortes que una celda regular, solo cambia el peso de
 * sorteo (5/50/45 en vez de 25/50/25) — decisión confirmada con el usuario.
 */
const BANDAS: Record<ContextoTier, BandaTier> = {
  ligaRegular: { corte1: 25, corte2: 75, probMalo: 25, probNormal: 50, probRaro: 25 },
  ligaMasCara: { corte1: 25, corte2: 75, probMalo: 5, probNormal: 50, probRaro: 45 },
  restoDelMundo: { corte1: 40, corte2: 60, probMalo: 40, probNormal: 20, probRaro: 40 },
};

interface PoolPorTier<T> {
  malo: T[];
  normal: T[];
  raro: T[];
}

/**
 * Divide el pool en 3 tiers por percentil de `rating` relativo a ESE pool
 * específico (nunca un valor global). Percentil del i-ésimo jugador
 * (ordenado ascendente, 0-indexado) = i/n * 100.
 */
function dividirPorTier<T extends { rating: number }>(
  pool: readonly T[],
  corte1: number,
  corte2: number,
): PoolPorTier<T> {
  const ordenado = [...pool].sort((a, b) => a.rating - b.rating);
  const n = ordenado.length;
  const malo: T[] = [];
  const normal: T[] = [];
  const raro: T[] = [];
  ordenado.forEach((jugador, i) => {
    const percentil = (i / n) * 100;
    if (percentil < corte1) malo.push(jugador);
    else if (percentil < corte2) normal.push(jugador);
    else raro.push(jugador);
  });
  return { malo, normal, raro };
}

/**
 * Divide el pool en Malo/Normal/Raro según los cortes de percentil del
 * contexto dado — expuesto también para verificación en tests, ya que el
 * percentil siempre es relativo a ESE pool específico, nunca a un valor
 * global (sección 3.2).
 */
export function clasificarPorTier<T extends { rating: number }>(
  pool: readonly T[],
  contexto: ContextoTier,
): PoolPorTier<T> {
  const banda = BANDAS[contexto];
  return dividirPorTier(pool, banda.corte1, banda.corte2);
}

/**
 * Sortea un jugador del pool según el contexto de tier. Si el tier elegido
 * por probabilidad está vacío pero el pool no, degrada a sorteo uniforme
 * sobre el pool completo (distinto del caso "pool agotado", que se maneja
 * antes de llamar a esta función).
 */
function sortearPorTier<T extends { rating: number }>(
  pool: readonly T[],
  contexto: ContextoTier,
  rng: Rng,
): T | null {
  if (pool.length === 0) return null;
  const banda = BANDAS[contexto];
  const { malo, normal, raro } = clasificarPorTier(pool, contexto);
  const r = rng() * 100;
  let tierElegido: readonly T[];
  if (r < banda.probMalo) tierElegido = malo;
  else if (r < banda.probMalo + banda.probNormal) tierElegido = normal;
  else tierElegido = raro;

  const poolDeSorteo = tierElegido.length > 0 ? tierElegido : pool;
  return poolDeSorteo[indiceUniforme(rng, poolDeSorteo.length)] ?? null;
}

/**
 * Sortea un jugador de liga (celda regular o la más cara), ya filtrado por
 * liga+posición+unicidad. Devuelve `null` si el pool está agotado (ningún
 * candidato elegible restante) — la celda simplemente no ofrece sobre.
 */
export function sortearJugadorLiga(
  pool: readonly Jugador[],
  esMasCaraDeLiga: boolean,
  rng: Rng,
): Jugador | null {
  return sortearPorTier(pool, esMasCaraDeLiga ? 'ligaMasCara' : 'ligaRegular', rng);
}

/** Sortea un jugador de Resto del Mundo (bandas 0-40/40-60/60-100, 40/20/40). */
export function sortearJugadorRestoDelMundo(pool: readonly Jugador[], rng: Rng): Jugador | null {
  return sortearPorTier(pool, 'restoDelMundo', rng);
}

/** Técnicos: sin tiers, sorteo uniforme sobre el pool completo (decisión confirmada con el usuario). */
export function sortearTecnico(pool: readonly Tecnico[], rng: Rng): Tecnico | null {
  if (pool.length === 0) return null;
  return pool[indiceUniforme(rng, pool.length)] ?? null;
}
