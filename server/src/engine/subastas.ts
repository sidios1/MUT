import type { EstadoSubasta, GameState } from '@mut/shared';
import { aplicarPagoObligatorio, buscarJugador, esTurnoDe } from './bankruptcy.js';
import { celdaEn, INCREMENTO_MINIMO_SUBASTA, PRECIO_INICIAL_SUBASTA } from './board.js';
import { resolverCompra } from './compras.js';
import type { Rng } from './rng.js';

function construirOrdenParticipantes(estado: GameState, decliner: string): string[] {
  const activos = estado.ordenAsientos.filter((id) => {
    const jugador = estado.jugadores.find((j) => j.id === id);
    return jugador !== undefined && !jugador.quebrado;
  });
  const n = activos.length;
  const idx = activos.indexOf(decliner);
  const orden: string[] = [];
  for (let i = 1; i <= n; i++) {
    const candidato = activos[(idx + i) % n];
    if (candidato !== undefined) orden.push(candidato);
  }
  return orden;
}

/**
 * Landing en celda libre, el jugador declina comprar directo: abre subasta
 * libre y ascendente entre todos los jugadores activos, incluido quien
 * declinó (sección 3).
 */
export function declinarYSubastar(estado: GameState, jugadorId: string): string | null {
  if (estado.faseTurno.tipo !== 'esperandoDecisionCompra') {
    return 'No hay una decisión de compra pendiente';
  }
  if (!esTurnoDe(estado, jugadorId)) {
    return 'No es tu turno';
  }
  const celdaIndex = estado.faseTurno.celdaIndex;
  const celda = celdaEn(celdaIndex);

  estado.faseSubasta = {
    celdaIndex,
    precioListaOriginal: celda.precio ?? 0,
    jugadorQueDeclino: jugadorId,
    ofertaActual: 0,
    jugadorConMejorOferta: null,
    ordenParticipantes: construirOrdenParticipantes(estado, jugadorId),
    indiceTurnoActual: 0,
    jugadoresPasados: [],
    huboAlgunaOferta: false,
  };
  estado.faseTurno = { tipo: 'subastaEnCurso' };
  return null;
}

function participantesActivos(subasta: EstadoSubasta): string[] {
  return subasta.ordenParticipantes.filter((id) => !subasta.jugadoresPasados.includes(id));
}

function siguienteTurnoSubasta(subasta: EstadoSubasta): void {
  const n = subasta.ordenParticipantes.length;
  for (let i = 1; i <= n; i++) {
    const idx = (subasta.indiceTurnoActual + i) % n;
    const candidato = subasta.ordenParticipantes[idx];
    if (candidato !== undefined && !subasta.jugadoresPasados.includes(candidato)) {
      subasta.indiceTurnoActual = idx;
      return;
    }
  }
}

function turnoDeSubastaValido(estado: GameState, jugadorId: string): EstadoSubasta | string {
  const subasta = estado.faseSubasta;
  if (!subasta || estado.faseTurno.tipo !== 'subastaEnCurso') {
    return 'No hay una subasta en curso';
  }
  const turnoActual = subasta.ordenParticipantes[subasta.indiceTurnoActual];
  if (turnoActual !== jugadorId) {
    return 'No es tu turno en la subasta';
  }
  return subasta;
}

export function ofertarSubasta(
  estado: GameState,
  jugadorId: string,
  monto: number,
  rng: Rng,
): string | null {
  const subasta = turnoDeSubastaValido(estado, jugadorId);
  if (typeof subasta === 'string') return subasta;

  const minimo =
    subasta.ofertaActual === 0
      ? PRECIO_INICIAL_SUBASTA
      : subasta.ofertaActual + INCREMENTO_MINIMO_SUBASTA;
  if (monto < minimo) {
    return `La oferta debe ser de al menos $${minimo}M`;
  }
  const jugador = buscarJugador(estado, jugadorId);
  if (jugador.presupuesto < monto) {
    return 'Presupuesto insuficiente para esta oferta';
  }

  subasta.ofertaActual = monto;
  subasta.jugadorConMejorOferta = jugadorId;
  subasta.huboAlgunaOferta = true;
  avanzarOFinalizarSubasta(estado, rng);
  return null;
}

export function pasarSubasta(estado: GameState, jugadorId: string, rng: Rng): string | null {
  const subasta = turnoDeSubastaValido(estado, jugadorId);
  if (typeof subasta === 'string') return subasta;

  if (!subasta.jugadoresPasados.includes(jugadorId)) {
    subasta.jugadoresPasados.push(jugadorId);
  }
  avanzarOFinalizarSubasta(estado, rng);
  return null;
}

function avanzarOFinalizarSubasta(estado: GameState, rng: Rng): void {
  const subasta = estado.faseSubasta;
  if (!subasta) return;

  const activos = participantesActivos(subasta);

  if (activos.length === 0) {
    // Nadie pujó nunca: el que declinó queda obligado a comprar a precio de lista.
    finalizarSubastaSinGanador(estado, rng);
    return;
  }
  if (
    subasta.huboAlgunaOferta &&
    activos.length === 1 &&
    activos[0] === subasta.jugadorConMejorOferta
  ) {
    finalizarSubastaConGanador(estado, rng);
    return;
  }
  siguienteTurnoSubasta(subasta);
}

function finalizarSubastaSinGanador(estado: GameState, rng: Rng): void {
  const subasta = estado.faseSubasta;
  if (!subasta) return;
  const decliner = buscarJugador(estado, subasta.jugadorQueDeclino);
  aplicarPagoObligatorio(estado, decliner, subasta.precioListaOriginal);
  estado.eventos.push({
    tipo: 'subasta',
    celdaIndex: subasta.celdaIndex,
    ganadorId: subasta.jugadorQueDeclino,
    monto: subasta.precioListaOriginal,
  });
  resolverCompra(estado, subasta.celdaIndex, subasta.jugadorQueDeclino, rng, {
    abreVentana: false,
    precioPagado: 0,
  });
  estado.faseSubasta = null;
}

function finalizarSubastaConGanador(estado: GameState, rng: Rng): void {
  const subasta = estado.faseSubasta;
  if (!subasta || subasta.jugadorConMejorOferta === null) return;
  const ganadorId = subasta.jugadorConMejorOferta;
  const ganador = buscarJugador(estado, ganadorId);
  ganador.presupuesto -= subasta.ofertaActual;
  estado.eventos.push({
    tipo: 'subasta',
    celdaIndex: subasta.celdaIndex,
    ganadorId,
    monto: subasta.ofertaActual,
  });
  resolverCompra(estado, subasta.celdaIndex, ganadorId, rng, {
    abreVentana: false,
    precioPagado: 0,
  });
  estado.faseSubasta = null;
}
