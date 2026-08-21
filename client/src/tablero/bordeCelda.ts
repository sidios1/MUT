/**
 * Deriva de qué borde del tablero es una celda (a partir de `posicionGrid`
 * en `geometriaTablero.ts`, que no se toca) — controla, en CSS, el ángulo
 * del gradiente y de qué lado va la franja/badge de color. Las esquinas
 * (fila y columna ambas en {1,11}) no tienen borde: su tratamiento visual
 * es fijo por `tipo`, no por posición en el perímetro.
 */
export type BordeTablero = 'arriba' | 'izquierda' | 'abajo' | 'derecha';

export function bordeCelda({
  fila,
  columna,
}: {
  fila: number;
  columna: number;
}): BordeTablero | null {
  const esEsquinaFila = fila === 1 || fila === 11;
  const esEsquinaColumna = columna === 1 || columna === 11;
  if (esEsquinaFila && esEsquinaColumna) return null;

  if (fila === 1) return 'arriba';
  if (columna === 1) return 'izquierda';
  if (fila === 11) return 'abajo';
  if (columna === 11) return 'derecha';
  return null;
}
