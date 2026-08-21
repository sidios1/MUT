/**
 * Color de texto (oscuro/claro) según el fondo, por luminancia relativa
 * WCAG — no un umbral naive tipo YIQ/128, que da la respuesta incorrecta
 * para al menos un color real de la paleta (`#3fa34d`, verde MLS) frente a
 * lo que efectivamente hace `Tablero.dc.html` (texto oscuro sobre ese
 * verde). Umbral 0.179 = punto donde WCAG considera 4.5:1 tanto contra
 * negro puro como contra blanco puro.
 */
const TEXTO_OSCURO = '#12171e';
const TEXTO_CLARO = '#fbf9f4';

function canalLineal(c: number): number {
  const normalizado = c / 255;
  return normalizado <= 0.03928
    ? normalizado / 12.92
    : Math.pow((normalizado + 0.055) / 1.055, 2.4);
}

export function colorTextoContraste(hex: string): string {
  const valor = hex.replace('#', '');
  const r = parseInt(valor.slice(0, 2), 16);
  const g = parseInt(valor.slice(2, 4), 16);
  const b = parseInt(valor.slice(4, 6), 16);
  const luminancia = 0.2126 * canalLineal(r) + 0.7152 * canalLineal(g) + 0.0722 * canalLineal(b);
  return luminancia > 0.179 ? TEXTO_OSCURO : TEXTO_CLARO;
}
