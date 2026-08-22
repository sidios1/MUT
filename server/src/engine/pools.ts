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

/**
 * Sección 3.2: piso absoluto de rating para el tier Raro. Análisis de
 * distribución real (2026-08-22, `datos/jugadores_monopoly.json`, filtrado
 * a las 9 posiciones de formación) mostró que el percentil puro no puede
 * garantizar "rating > 83" — el percentil 75 de MLS es 73 y el de Liga
 * Portugal es 74, muy por debajo del piso. `RATING_MINIMO_RARO` es el
 * mecanismo elegido: cuando el pool tiene candidatos suficientes con
 * `rating >= RATING_MINIMO_RARO`, el tier Raro pasa a ser exactamente ese
 * subconjunto (piso absoluto, no percentil) para garantizar que "Raro"
 * signifique realmente >83, no solo "top relativo de un pool débil".
 */
const RATING_MINIMO_RARO = 84;

/**
 * Tamaño mínimo del subconjunto `rating >= RATING_MINIMO_RARO` para activar
 * el piso absoluto en un pool dado. Por debajo de esto el pool no puede
 * sostener sorteos repetidos del tier Raro durante una partida completa sin
 * vaciarse (la unicidad global retira cada jugador tras salir una vez) —
 * MLS (3 candidatos) y Liga Portugal (1 candidato) están por debajo de este
 * piso con los datos reales; ver sección 3.2 del reglamento para el detalle
 * completo por liga.
 */
const MIN_CANDIDATOS_RARO_ABSOLUTO = 5;

interface BandaHibrida {
  /** Percentil de corte Malo/Normal dentro del sub-pool que queda debajo del piso absoluto de Raro. */
  corte1RestoMaloNormal: number;
  probMalo: number;
  probNormal: number;
  probRaro: number;
}

interface BandaFallback {
  /** Percentil de corte entre Malo y Normal. */
  corte1: number;
  /** Percentil de corte entre Normal y Raro. */
  corte2: number;
  probMalo: number;
  probNormal: number;
  probRaro: number;
}

/**
 * Modo "híbrido" (sección 3.2): activo cuando el pool sostiene el piso
 * absoluto de Raro (`RATING_MINIMO_RARO`, ver arriba). El peso de sorteo se
 * empuja fuerte hacia Raro porque, en este modo, Raro = 100% jugadores >83
 * por construcción — el peso de probabilidad se traduce directo en
 * probabilidad de resultado >83. La celda más cara mantiene el mismo
 * concepto de "mejores odds" que antes, ahora todavía más extremo.
 */
const BANDAS_HIBRIDO: Record<ContextoTier, BandaHibrida> = {
  ligaRegular: { corte1RestoMaloNormal: 25, probMalo: 5, probNormal: 20, probRaro: 75 },
  ligaMasCara: { corte1RestoMaloNormal: 25, probMalo: 5, probNormal: 15, probRaro: 80 },
  restoDelMundo: { corte1RestoMaloNormal: 40, probMalo: 10, probNormal: 20, probRaro: 70 },
};

/**
 * Modo "fallback" (sección 3.2): percentil puro, igual mecanismo que antes
 * de este cambio. Activo solo cuando el pool NO sostiene el piso absoluto
 * (MLS y Liga Portugal con los datos reales de hoy) — ahí no hay forma de
 * que la mayoría de resultados sea >83 sin vaciar el pool Raro, así que se
 * documenta como limitación conocida en vez de forzarlo.
 */
const BANDAS_FALLBACK: Record<ContextoTier, BandaFallback> = {
  ligaRegular: { corte1: 25, corte2: 75, probMalo: 20, probNormal: 35, probRaro: 45 },
  ligaMasCara: { corte1: 25, corte2: 75, probMalo: 5, probNormal: 35, probRaro: 60 },
  restoDelMundo: { corte1: 40, corte2: 60, probMalo: 40, probNormal: 20, probRaro: 40 },
};

interface PoolPorTier<T> {
  malo: T[];
  normal: T[];
  raro: T[];
}

interface ResolucionTier<T> extends PoolPorTier<T> {
  probMalo: number;
  probNormal: number;
  probRaro: number;
}

/**
 * Divide el pool en 3 tiers por percentil de `rating` relativo a ESE pool
 * específico (nunca un valor global). Percentil del i-ésimo jugador
 * (ordenado ascendente, 0-indexado) = i/n * 100. Usado tal cual en modo
 * fallback, y (sin el tercer tier) para partir Malo/Normal en modo híbrido.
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
 * Punto único de clasificación (sección 3.2): decide modo híbrido vs.
 * fallback según si el pool sostiene `MIN_CANDIDATOS_RARO_ABSOLUTO`
 * candidatos con `rating >= RATING_MINIMO_RARO`, y devuelve tanto los 3
 * tiers como las probabilidades de sorteo que corresponden a ese modo (las
 * probabilidades dependen del modo, no solo del contexto).
 */
function resolverTier<T extends { rating: number }>(
  pool: readonly T[],
  contexto: ContextoTier,
): ResolucionTier<T> {
  const raroAbsoluto = pool.filter((j) => j.rating >= RATING_MINIMO_RARO);
  if (raroAbsoluto.length >= MIN_CANDIDATOS_RARO_ABSOLUTO) {
    const banda = BANDAS_HIBRIDO[contexto];
    const resto = pool.filter((j) => j.rating < RATING_MINIMO_RARO);
    const { malo, normal } = dividirPorTier(resto, banda.corte1RestoMaloNormal, 100);
    return {
      malo,
      normal,
      raro: raroAbsoluto,
      probMalo: banda.probMalo,
      probNormal: banda.probNormal,
      probRaro: banda.probRaro,
    };
  }
  const banda = BANDAS_FALLBACK[contexto];
  const { malo, normal, raro } = dividirPorTier(pool, banda.corte1, banda.corte2);
  return {
    malo,
    normal,
    raro,
    probMalo: banda.probMalo,
    probNormal: banda.probNormal,
    probRaro: banda.probRaro,
  };
}

/**
 * Divide el pool en Malo/Normal/Raro según el modo que le corresponda
 * (híbrido o fallback, sección 3.2) — expuesto también para verificación en
 * tests. El piso absoluto de Raro en modo híbrido no es percentil, pero
 * Malo/Normal siguen siendo percentil relativo a ESE pool específico, nunca
 * un valor global.
 */
export function clasificarPorTier<T extends { rating: number }>(
  pool: readonly T[],
  contexto: ContextoTier,
): PoolPorTier<T> {
  const { malo, normal, raro } = resolverTier(pool, contexto);
  return { malo, normal, raro };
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
  const { malo, normal, raro, probMalo, probNormal } = resolverTier(pool, contexto);
  const r = rng() * 100;
  let tierElegido: readonly T[];
  if (r < probMalo) tierElegido = malo;
  else if (r < probMalo + probNormal) tierElegido = normal;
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
