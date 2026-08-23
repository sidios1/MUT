import type { GameState, PropuestaIntercambio, ReferenciaEntrada } from '@mut/shared';
import { buscarJugador } from './bankruptcy.js';
import { coincideConEntrada } from './miClub.js';

function tieneTodasLasEntradas(
  miClub: GameState['jugadores'][number]['miClub'],
  entradas: ReferenciaEntrada[],
): boolean {
  return entradas.every((ref) => miClub.some((entrada) => coincideConEntrada(entrada, ref)));
}

function hayDuplicados(entradas: ReferenciaEntrada[]): boolean {
  return entradas.some(
    (ref, i) => entradas.findIndex((otra) => coincideEntreReferencias(ref, otra)) !== i,
  );
}

function coincideEntreReferencias(a: ReferenciaEntrada, b: ReferenciaEntrada): boolean {
  if (a.tipo === 'jugador' && b.tipo === 'jugador') return a.jugadorId === b.jugadorId;
  if (a.tipo === 'tecnico' && b.tipo === 'tecnico') return a.tecnicoId === b.tecnicoId;
  return false;
}

function transferirEntradas(
  origen: GameState['jugadores'][number],
  destino: GameState['jugadores'][number],
  entradas: ReferenciaEntrada[],
): void {
  for (const ref of entradas) {
    const indice = origen.miClub.findIndex((entrada) => coincideConEntrada(entrada, ref));
    const [entradaTransferida] = origen.miClub.splice(indice, 1);
    if (entradaTransferida) destino.miClub.push(entradaTransferida);
  }
}

/**
 * Sección 3: "intercambio libre en cualquier momento, dinero y/o
 * jugadores". Crea una propuesta pendiente — no mueve nada todavía, eso
 * ocurre recién en `aceptarIntercambio`. Sin chequeo de presupuesto acá:
 * nada se transfiere hasta que el destinatario acepta.
 */
export function proponerIntercambio(
  estado: GameState,
  jugadorId: string,
  paraId: string,
  ofreceDinero: number,
  ofreceEntradas: ReferenciaEntrada[],
  pideDinero: number,
  pideEntradas: ReferenciaEntrada[],
): string | null {
  if (paraId === jugadorId) {
    return 'No podés proponerte un intercambio a vos mismo';
  }
  const proponente = buscarJugador(estado, jugadorId);
  const destinatario = estado.jugadores.find((j) => j.id === paraId);
  if (!destinatario) {
    return 'Jugador destinatario desconocido';
  }
  if (ofreceDinero < 0 || pideDinero < 0) {
    return 'El dinero ofrecido o pedido no puede ser negativo';
  }
  if (hayDuplicados(ofreceEntradas) || hayDuplicados(pideEntradas)) {
    return 'Hay una carta repetida en la propuesta';
  }
  if (!tieneTodasLasEntradas(proponente.miClub, ofreceEntradas)) {
    return 'Ofrecés una carta que no está en tu Mi Club';
  }
  if (!tieneTodasLasEntradas(destinatario.miClub, pideEntradas)) {
    return 'Pedís una carta que no está en el Mi Club del destinatario';
  }

  const propuesta: PropuestaIntercambio = {
    id: `intercambio-${estado.siguienteIdIntercambio}`,
    deId: jugadorId,
    paraId,
    ofreceDinero,
    ofreceEntradas,
    pideDinero,
    pideEntradas,
  };
  estado.siguienteIdIntercambio += 1;
  estado.intercambios.push(propuesta);
  return null;
}

function buscarPropuesta(estado: GameState, propuestaId: string): PropuestaIntercambio | null {
  return estado.intercambios.find((p) => p.id === propuestaId) ?? null;
}

/**
 * Aplica atómicamente el intercambio: re-valida ownership de todas las
 * cartas y presupuesto de ambos lados contra el estado ACTUAL (pudo haber
 * cambiado desde que se propuso), y solo si todo es válido mueve dinero y
 * cartas. Igual que `comprarSobre`: nunca deja a nadie en negativo, ni al
 * proponente ni al destinatario — un intercambio no puede quebrar a nadie.
 */
export function aceptarIntercambio(
  estado: GameState,
  jugadorId: string,
  propuestaId: string,
): string | null {
  const propuesta = buscarPropuesta(estado, propuestaId);
  if (!propuesta) {
    return 'Esa propuesta de intercambio ya no existe';
  }
  if (jugadorId !== propuesta.paraId) {
    return 'Solo el destinatario puede aceptar este intercambio';
  }

  const deJugador = buscarJugador(estado, propuesta.deId);
  const paraJugador = buscarJugador(estado, propuesta.paraId);

  if (
    !tieneTodasLasEntradas(deJugador.miClub, propuesta.ofreceEntradas) ||
    !tieneTodasLasEntradas(paraJugador.miClub, propuesta.pideEntradas)
  ) {
    return 'La propuesta ya no es válida, alguna carta ya no está disponible';
  }
  if (deJugador.presupuesto < propuesta.ofreceDinero) {
    return 'El proponente ya no puede cubrir el dinero ofrecido';
  }
  if (paraJugador.presupuesto < propuesta.pideDinero) {
    return 'No tenés fondos suficientes para aceptar este intercambio';
  }

  deJugador.presupuesto -= propuesta.ofreceDinero;
  paraJugador.presupuesto += propuesta.ofreceDinero;
  paraJugador.presupuesto -= propuesta.pideDinero;
  deJugador.presupuesto += propuesta.pideDinero;

  transferirEntradas(deJugador, paraJugador, propuesta.ofreceEntradas);
  transferirEntradas(paraJugador, deJugador, propuesta.pideEntradas);

  estado.intercambios = estado.intercambios.filter((p) => p.id !== propuestaId);
  estado.eventos.push({
    tipo: 'intercambio',
    deId: propuesta.deId,
    paraId: propuesta.paraId,
    dineroDeId: propuesta.ofreceDinero,
    dineroParaId: propuesta.pideDinero,
    entradasDeId: propuesta.ofreceEntradas.length,
    entradasParaId: propuesta.pideEntradas.length,
  });
  return null;
}

export function rechazarIntercambio(
  estado: GameState,
  jugadorId: string,
  propuestaId: string,
): string | null {
  const propuesta = buscarPropuesta(estado, propuestaId);
  if (!propuesta) {
    return 'Esa propuesta de intercambio ya no existe';
  }
  if (jugadorId !== propuesta.paraId) {
    return 'Solo el destinatario puede rechazar este intercambio';
  }
  estado.intercambios = estado.intercambios.filter((p) => p.id !== propuestaId);
  return null;
}

export function cancelarIntercambio(
  estado: GameState,
  jugadorId: string,
  propuestaId: string,
): string | null {
  const propuesta = buscarPropuesta(estado, propuestaId);
  if (!propuesta) {
    return 'Esa propuesta de intercambio ya no existe';
  }
  if (jugadorId !== propuesta.deId) {
    return 'Solo quien propuso el intercambio puede cancelarlo';
  }
  estado.intercambios = estado.intercambios.filter((p) => p.id !== propuestaId);
  return null;
}
