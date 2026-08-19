/** Fuente de azar inyectable — devuelve un float en [0, 1). */
export type Rng = () => number;

/**
 * PRNG determinístico (mulberry32) para tests reproducibles y para que el
 * motor nunca dependa de `Math.random` directamente.
 */
export function crearRngSemilla(seed: number): Rng {
  let estado = seed >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Entero uniforme en [1, caras], usando el Rng inyectado (para dados). */
export function tirarDado(rng: Rng, caras = 6): number {
  return Math.floor(rng() * caras) + 1;
}

/** Índice uniforme en [0, longitud) — helper para elegir de un array no vacío. */
export function indiceUniforme(rng: Rng, longitud: number): number {
  return Math.floor(rng() * longitud);
}
