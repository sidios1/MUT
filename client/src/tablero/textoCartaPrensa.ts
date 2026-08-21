/**
 * Los 16 textos oficiales de la sección 4 de REGLAS_MONOPOLY_ULTIMATE_TEAM.md.
 * Vive solo en el cliente — el servidor nunca manda texto, solo el número
 * de carta (1-16) dentro de un evento `{ tipo: 'cartaPrensa', carta }`.
 */
export const TEXTO_CARTA_PRENSA: Record<number, string> = {
  1: 'Fichaje bomba: tu próximo sobre cuesta mitad de precio',
  2: 'Viral en redes: recibe $50M en patrocinio',
  3: 'Escándalo de vestuario: pierdes 1 turno',
  4: 'Lesión de último minuto: pierdes un jugador aleatorio de tu equipo',
  5: 'Descendiste: vas directo a Descendido',
  6: 'Entrevista exclusiva: recibe $25M',
  7: 'Crisis de resultados: paga $40M',
  8: 'Fichaje sorpresa: puedes robar un jugador de Mi Club de cualquier rival',
  9: 'Renovación de contrato: recibe $35M',
  10: 'Rumor de salida: paga $30M en gastos de agente',
  11: 'Portada de revista: avanza hasta Nueva Temporada y cobra el paso',
  12: 'Bono de contrato: avanza hasta la próxima celda de Prensa Deportiva (sin cobrar el paso)',
  13: 'Doble fichaje: compra dos sobres al precio de uno (misma liga)',
  14: 'Fake news: paga $20M en gestión de crisis',
  15: 'Racha ganadora: recibe $60M',
  16: 'Cambio de agente: elige un jugador de Mi Club y cámbialo por un sobre nuevo de esa misma liga',
};
