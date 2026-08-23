import type { ConceptoPago, EventoLog, MotivoDescendido } from '@mut/shared';
import { celdaEn } from '@mut/shared';
import { TEXTO_CARTA_PRENSA } from '../tablero/textoCartaPrensa.js';

export interface ContextoFormatoEvento {
  nombrePorJugador: Record<string, string>;
}

function nombreDe(ctx: ContextoFormatoEvento, jugadorId: string): string {
  return ctx.nombrePorJugador[jugadorId] ?? jugadorId;
}

const TEXTO_CONCEPTO: Record<ConceptoPago, string> = {
  impuesto: 'impuesto',
  palco: 'Palco del Club',
  multaDescendido: 'fianza de Descendido',
  cartaPrensa: 'Prensa Deportiva',
  pasoPorGo: 'Nueva Temporada',
  renegociacion: 'renegociación forzada',
};

const TEXTO_MOTIVO: Record<MotivoDescendido, string> = {
  celda: 'cayó en Ir a Descendido',
  dobles: '3 dobles seguidos',
  carta: 'carta de Prensa Deportiva',
};

/** Traduce un `EventoLog` (el que viaja por red) a un string legible para el HUD/toasts. */
export function formatoEvento(evento: EventoLog, ctx: ContextoFormatoEvento): string {
  switch (evento.tipo) {
    case 'tirada': {
      const dobles = evento.dado1 === evento.dado2 ? ' — ¡Dobles!' : '';
      return `${nombreDe(ctx, evento.jugadorId)} tiró ${evento.dado1}-${evento.dado2}${dobles}`;
    }
    case 'pago': {
      const signo = evento.monto >= 0 ? '+' : '-';
      const monto = Math.abs(evento.monto);
      return `${nombreDe(ctx, evento.jugadorId)} ${signo}$${monto}M (${TEXTO_CONCEPTO[evento.concepto]})`;
    }
    case 'compra': {
      const celda = celdaEn(evento.celdaIndex);
      return `${nombreDe(ctx, evento.jugadorId)} compró un sobre en la celda ${celda.indice} por $${evento.precio}M`;
    }
    case 'subasta':
      return `${nombreDe(ctx, evento.ganadorId)} se quedó la celda ${evento.celdaIndex} por $${evento.monto}M en subasta`;
    case 'cartaPrensa': {
      const texto = TEXTO_CARTA_PRENSA[evento.carta] ?? `carta desconocida (${evento.carta})`;
      return `${nombreDe(ctx, evento.jugadorId)} robó Prensa Deportiva: ${texto}`;
    }
    case 'entroADescendido':
      return `${nombreDe(ctx, evento.jugadorId)} entró a Descendido (${TEXTO_MOTIVO[evento.motivo]})`;
    case 'quiebra':
      return `${nombreDe(ctx, evento.jugadorId)} quebró`;
    case 'categoriaResuelta':
      return `${nombreDe(ctx, evento.ganadorId)} ganó la categoría ${evento.slot}`;
    case 'resultadoFinal':
      return `¡${nombreDe(ctx, evento.ganadorId)} ganó la partida!`;
    case 'intercambio': {
      const partes: string[] = [];
      if (evento.dineroDeId > 0) partes.push(`$${evento.dineroDeId}M`);
      if (evento.entradasDeId > 0) partes.push(`${evento.entradasDeId} carta(s)`);
      const partesVuelta: string[] = [];
      if (evento.dineroParaId > 0) partesVuelta.push(`$${evento.dineroParaId}M`);
      if (evento.entradasParaId > 0) partesVuelta.push(`${evento.entradasParaId} carta(s)`);
      return `${nombreDe(ctx, evento.deId)} le dio ${partes.join(' + ') || 'nada'} a ${nombreDe(ctx, evento.paraId)} a cambio de ${partesVuelta.join(' + ') || 'nada'}`;
    }
  }
}
