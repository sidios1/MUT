import type { EntradaMiClub, GameState, ReferenciaEntrada } from '@mut/shared';
import { aplicarPagoObligatorio, buscarJugador } from './bankruptcy.js';

function coincideConEntrada(entrada: EntradaMiClub, referencia: ReferenciaEntrada): boolean {
  if (entrada.tipo === 'jugador' && referencia.tipo === 'jugador') {
    return entrada.jugador.id === referencia.jugadorId;
  }
  if (entrada.tipo === 'tecnico' && referencia.tipo === 'tecnico') {
    return entrada.tecnico.id === referencia.tecnicoId;
  }
  return false;
}

/**
 * Sección 3: durante la ventana de renegociación forzada, cualquiera parado
 * en esa celda (que no sea el comprador original) puede forzar la reventa
 * pagando 200% del último precio pagado (compuesto sobre reventas
 * anteriores, no sobre el precio original).
 */
export function forzarRenegociacion(
  estado: GameState,
  jugadorId: string,
  celdaIndex: number,
): string | null {
  const celdaEstado = estado.celdas[celdaIndex];
  const ventana = celdaEstado?.ventanaRenegociacion;
  if (!ventana) {
    return 'No hay ventana de renegociación abierta en esa celda';
  }
  if (ventana.entrada === null) {
    return 'La compra todavía está en curso, no se puede renegociar todavía';
  }
  if (ventana.compradorId === jugadorId) {
    return 'No podés forzar la renegociación de tu propia compra';
  }

  const forzador = buscarJugador(estado, jugadorId);
  if (forzador.posicionTablero !== celdaIndex) {
    return 'Solo quien está parado en esa celda puede forzar la renegociación';
  }

  const nuevoPrecio = ventana.precioUltimoPagado * 2;
  const quebro = aplicarPagoObligatorio(estado, forzador, nuevoPrecio);
  estado.eventos.push({
    tipo: 'pago',
    jugadorId,
    monto: -nuevoPrecio,
    concepto: 'renegociacion',
  });
  if (quebro) {
    // Se cobró el intento (quiebra inmediata, sin liquidación forzada) pero
    // no se transfiere la carta.
    return null;
  }

  const vendedor = buscarJugador(estado, ventana.compradorId);
  const indiceEntrada = vendedor.miClub.findIndex((entrada) =>
    coincideConEntrada(entrada, ventana.entrada!),
  );
  if (indiceEntrada === -1) {
    return 'La carta ya no está disponible para renegociar';
  }
  const [entradaTransferida] = vendedor.miClub.splice(indiceEntrada, 1);
  if (entradaTransferida) {
    forzador.miClub.push(entradaTransferida);
  }

  ventana.compradorId = jugadorId;
  ventana.precioUltimoPagado = nuevoPrecio;
  return null;
}
