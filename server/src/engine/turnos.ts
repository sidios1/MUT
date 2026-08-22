import type { GameState, JugadorEnPartida } from '@mut/shared';
import { iniciarFaseArmado } from './armado.js';
import { aplicarPagoObligatorio, buscarJugador, contarJugadoresActivos } from './bankruptcy.js';
import { celdaEn, MULTA_DESCENSO, PRECIO_GO } from './board.js';
import { robarYAplicarCarta } from './cartasPrensa.js';
import { entrarADescendido } from './descendido.js';
import { quitarJugadorAleatorio } from './miClub.js';
import { tirarDado, type Rng } from './rng.js';

function cerrarVentanasDelComprador(estado: GameState, jugadorId: string): void {
  for (const celda of estado.celdas) {
    if (celda.ventanaRenegociacion?.compradorId === jugadorId) {
      celda.ventanaRenegociacion = null;
    }
  }
}

/**
 * Efecto de caer (o resolver una carta que reubica) en `celdaIndex` —
 * sección 2. Deja `faseTurno` en 'esperandoTirada' si no hay nada más que
 * decidir, o en la fase bloqueante correspondiente si sí.
 */
export function resolverEfectoDeCelda(
  estado: GameState,
  jugadorId: string,
  celdaIndex: number,
  rng: Rng,
): void {
  const celda = celdaEn(celdaIndex);
  const jugador = buscarJugador(estado, jugadorId);

  switch (celda.tipo) {
    case 'go':
    case 'carcelVisita':
    case 'pausaDeHidratacion':
      estado.faseTurno = { tipo: 'esperandoTirada' };
      return;
    case 'palcoDelClub': {
      const monto = estado.palcoDelClub;
      jugador.presupuesto += monto;
      estado.palcoDelClub = 0;
      if (monto > 0) {
        estado.eventos.push({ tipo: 'pago', jugadorId, monto, concepto: 'palco' });
      }
      estado.faseTurno = { tipo: 'esperandoTirada' };
      return;
    }
    case 'irADescendido':
      entrarADescendido(jugador);
      estado.eventos.push({ tipo: 'entroADescendido', jugadorId, motivo: 'celda' });
      estado.faseTurno = { tipo: 'esperandoTirada' };
      return;
    case 'impuesto': {
      const monto = celda.precio ?? 0;
      aplicarPagoObligatorio(estado, jugador, monto);
      estado.eventos.push({ tipo: 'pago', jugadorId, monto: -monto, concepto: 'impuesto' });
      estado.palcoDelClub += monto;
      estado.faseTurno = { tipo: 'esperandoTirada' };
      return;
    }
    case 'prensaDeportiva':
      robarYAplicarCarta(estado, jugadorId, rng);
      return;
    case 'liga':
    case 'restoDelMundo':
    case 'tecnicos': {
      const celdaEstado = estado.celdas[celdaIndex];
      if (celdaEstado?.ventanaRenegociacion) {
        // Ventana de renegociación abierta: no hay decisión de compra — el
        // jugador parado ahí puede optar por `forzarRenegociacion` por su
        // cuenta, pero el turno sigue su curso normal.
        estado.faseTurno = { tipo: 'esperandoTirada' };
        return;
      }
      // Sección 1: mientras este jugador no haya completado su propia
      // primera vuelta, comprar sobres queda deshabilitado para él — el
      // resto de los efectos de celda (impuestos, Prensa Deportiva) no pasan
      // por esta rama y no están gateados por este flag.
      if (!jugador.primeraVueltaCompletada) {
        estado.faseTurno = { tipo: 'esperandoTirada' };
        return;
      }
      estado.faseTurno = { tipo: 'esperandoDecisionCompra', celdaIndex };
      return;
    }
  }
}

function moverYResolver(
  estado: GameState,
  jugador: JugadorEnPartida,
  pasos: number,
  rng: Rng,
): void {
  const posicionAnterior = jugador.posicionTablero;
  const nuevaPosicion = (posicionAnterior + pasos) % 40;
  jugador.posicionTablero = nuevaPosicion;

  if (nuevaPosicion < posicionAnterior) {
    // Dio la vuelta completa al tablero (pasó o cayó en GO) — sección 1:
    // esto es lo que marca, para ESTE jugador, que completó su primera
    // vuelta y ya puede comprar sobres (ver gate en resolverEfectoDeCelda).
    jugador.presupuesto += PRECIO_GO;
    jugador.primeraVueltaCompletada = true;
    estado.eventos.push({
      tipo: 'pago',
      jugadorId: jugador.id,
      monto: PRECIO_GO,
      concepto: 'pasoPorGo',
    });
  }

  resolverEfectoDeCelda(estado, jugador.id, nuevaPosicion, rng);
}

function procesarIntentoDescendido(
  estado: GameState,
  jugador: JugadorEnPartida,
  suma: number,
  esDoble: boolean,
  rng: Rng,
): void {
  if (esDoble) {
    jugador.enDescendido = false;
    jugador.intentosDescendidoUsados = 0;
    // Salir por dobles no otorga turno extra (convención estándar de Monopoly).
    estado.pendienteAvanzarTurno = true;
    moverYResolver(estado, jugador, suma, rng);
    return;
  }

  jugador.intentosDescendidoUsados += 1;
  if (jugador.intentosDescendidoUsados >= 3) {
    quitarJugadorAleatorio(jugador, rng);
    jugador.enDescendido = false;
    jugador.intentosDescendidoUsados = 0;
  }
  estado.pendienteAvanzarTurno = true;
  estado.faseTurno = { tipo: 'esperandoTirada' };
}

/**
 * Sección 2.1: 2 dados, dobles = turno extra, 3 dobles seguidos = Descendido
 * directo (anula el movimiento de esa tirada). Si el jugador está en
 * Descendido, la tirada es un intento de salida (sección 5), no un
 * movimiento normal.
 */
export function tirarDados(estado: GameState, jugadorId: string, rng: Rng): string | null {
  if (estado.faseTurno.tipo !== 'esperandoTirada') {
    return 'No se puede tirar los dados ahora';
  }
  const jugadorActualId = estado.ordenAsientos[estado.turnoActualIndex];
  if (jugadorActualId !== jugadorId) {
    return 'No es tu turno';
  }
  const jugador = buscarJugador(estado, jugadorId);
  if (jugador.quebrado) {
    return 'Un jugador en quiebra no puede tirar los dados';
  }

  cerrarVentanasDelComprador(estado, jugadorId);

  const d1 = tirarDado(rng);
  const d2 = tirarDado(rng);
  const esDoble = d1 === d2;
  estado.eventos.push({ tipo: 'tirada', jugadorId, dado1: d1, dado2: d2 });

  if (jugador.enDescendido) {
    procesarIntentoDescendido(estado, jugador, d1 + d2, esDoble, rng);
    return null;
  }

  if (esDoble) {
    estado.dobleConsecutivos += 1;
    if (estado.dobleConsecutivos >= 3) {
      estado.dobleConsecutivos = 0;
      entrarADescendido(jugador);
      estado.eventos.push({ tipo: 'entroADescendido', jugadorId, motivo: 'dobles' });
      estado.pendienteAvanzarTurno = true;
      estado.faseTurno = { tipo: 'esperandoTirada' };
      return null;
    }
    estado.pendienteAvanzarTurno = false;
  } else {
    estado.dobleConsecutivos = 0;
    estado.pendienteAvanzarTurno = true;
  }

  moverYResolver(estado, jugador, d1 + d2, rng);
  return null;
}

/** Pagar la multa de $25M sale de Descendido y permite tirar y mover ese mismo turno (sección 5). */
export function pagarFianzaDescendido(estado: GameState, jugadorId: string): string | null {
  if (estado.faseTurno.tipo !== 'esperandoTirada') {
    return 'No se puede pagar la fianza ahora';
  }
  const jugadorActualId = estado.ordenAsientos[estado.turnoActualIndex];
  if (jugadorActualId !== jugadorId) {
    return 'No es tu turno';
  }
  const jugador = buscarJugador(estado, jugadorId);
  if (!jugador.enDescendido) {
    return 'No estás en Descendido';
  }

  const quebro = aplicarPagoObligatorio(estado, jugador, MULTA_DESCENSO);
  estado.eventos.push({
    tipo: 'pago',
    jugadorId,
    monto: -MULTA_DESCENSO,
    concepto: 'multaDescendido',
  });
  jugador.enDescendido = false;
  jugador.intentosDescendidoUsados = 0;
  if (quebro) {
    estado.pendienteAvanzarTurno = true;
  }
  return null;
}

function estaQuebrado(estado: GameState, indice: number): boolean {
  const id = estado.ordenAsientos[indice];
  const jugador = estado.jugadores.find((j) => j.id === id);
  return jugador?.quebrado ?? true;
}

/**
 * Avanza `turnoActualIndex` al siguiente jugador activo, saltando a los
 * quebrados, cuenta rondas al dar la vuelta a la mesa, y dispara la fase de
 * armado (sección 7) al superar `totalRondas` o si queda ≤1 jugador activo
 * — la partida ya no salta directo a `'finalizado'`, primero arma y vota.
 */
export function avanzarTurno(estado: GameState, ahora: number = Date.now()): void {
  if (contarJugadoresActivos(estado) <= 1) {
    estado.faseTurno = { tipo: 'esperandoTirada' };
    iniciarFaseArmado(estado, ahora);
    return;
  }

  const n = estado.ordenAsientos.length;
  let indice = estado.turnoActualIndex;
  let vueltas = 0;
  do {
    const anterior = indice;
    indice = (indice + 1) % n;
    if (indice <= anterior) vueltas += 1;
  } while (estaQuebrado(estado, indice));

  estado.turnoActualIndex = indice;
  estado.rondaActual += vueltas;
  estado.faseTurno = { tipo: 'esperandoTirada' };

  if (estado.rondaActual > estado.configuracion.totalRondas) {
    iniciarFaseArmado(estado, ahora);
  }
}
