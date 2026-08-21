/**
 * Geometría del grid 11x11 de `Tablero.dc.html` (4 esquinas de 112px + 9
 * celdas de 86.22px por lado = 40 celdas), portada a funciones puras: la
 * posición de grid (fila/columna 1-11) para `<Celda>` y el centro en
 * píxeles para `<Ficha>` (que se anima con `left`/`top`, no puede animar
 * `grid-row`/`grid-column`). Índices 0-39 en el orden clásico de Monopoly,
 * igual que `CELDAS` en @mut/shared: 0 esquina inferior-derecha, subiendo
 * por la derecha hasta 10 (esquina inferior-izquierda), por la izquierda
 * hasta 20 (esquina superior-izquierda), por arriba hasta 30 (esquina
 * superior-derecha), y bajando por la derecha de vuelta a 0.
 */
const BORDE = 112;
const CELDA = 86.22;
export const TAMANIO_TABLERO = BORDE * 2 + CELDA * 9;

export function posicionGrid(indice: number): { fila: number; columna: number } {
  const i = ((indice % 40) + 40) % 40;
  if (i <= 10) return { fila: 11, columna: 11 - i };
  if (i <= 20) return { fila: 21 - i, columna: 1 };
  if (i <= 30) return { fila: 1, columna: i - 19 };
  return { fila: i - 29, columna: 11 };
}

function inicioEje(indiceEje: number): number {
  return indiceEje === 1 ? 0 : BORDE + (indiceEje - 2) * CELDA;
}

function tamanioEje(indiceEje: number): number {
  return indiceEje === 1 || indiceEje === 11 ? BORDE : CELDA;
}

export function centroPixeles(indice: number): { x: number; y: number } {
  const { fila, columna } = posicionGrid(indice);
  return {
    x: inicioEje(columna) + tamanioEje(columna) / 2,
    y: inicioEje(fila) + tamanioEje(fila) / 2,
  };
}
