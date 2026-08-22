import type { EstadoMazoPrensa, GameState } from '@mut/shared';
import { aplicarPagoObligatorio, buscarJugador, esTurnoDe } from './bankruptcy.js';
import { celdaEn, PRECIO_GO } from './board.js';
import { entrarADescendido } from './descendido.js';
import { quitarJugadorAleatorio } from './miClub.js';
import { marcarJugadorExtraido, poolLigaPosicion, sortearJugadorLiga } from './pools.js';
import { indiceUniforme, type Rng } from './rng.js';
// Dependencia circular intencional con turnos.ts: "Suspensión mediática"
// reubica al jugador y debe resolver el efecto de la nueva celda (que puede
// volver a ser Prensa Deportiva); aterrizar en Prensa Deportiva a su vez
// roba una carta. Ambos módulos solo declaran funciones puras invocadas en
// tiempo de ejecución, nunca en tiempo de carga, así que el ciclo es seguro.
import { resolverEfectoDeCelda } from './turnos.js';

function barajar<T>(items: readonly T[], rng: Rng): T[] {
  const copia = [...items];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = indiceUniforme(rng, i + 1);
    const tmp = copia[i]!;
    copia[i] = copia[j]!;
    copia[j] = tmp;
  }
  return copia;
}

/** Baraja única de 16 cartas (sección 4), sin reposición hasta agotarse. */
export function crearMazoInicial(rng: Rng): EstadoMazoPrensa {
  const ids = Array.from({ length: 16 }, (_, i) => i + 1);
  return { mazo: barajar(ids, rng), descarte: [] };
}

function robarCarta(mazoPrensa: EstadoMazoPrensa, rng: Rng): number {
  if (mazoPrensa.mazo.length === 0) {
    mazoPrensa.mazo = barajar(mazoPrensa.descarte, rng);
    mazoPrensa.descarte = [];
  }
  const carta = mazoPrensa.mazo.pop();
  if (carta === undefined) {
    throw new Error('Mazo de Prensa Deportiva vacío incluso después de remezclar el descarte');
  }
  mazoPrensa.descarte.push(carta);
  return carta;
}

function algunRivalTieneJugadores(estado: GameState, jugadorId: string): boolean {
  return estado.jugadores.some(
    (j) => j.id !== jugadorId && j.miClub.some((e) => e.tipo === 'jugador'),
  );
}

/** Sección 2: caer en una celda de Prensa Deportiva roba una carta y aplica su efecto. */
export function robarYAplicarCarta(estado: GameState, jugadorId: string, rng: Rng): void {
  const carta = robarCarta(estado.mazoPrensa, rng);
  estado.eventos.push({ tipo: 'cartaPrensa', jugadorId, carta });
  aplicarCarta(estado, jugadorId, carta, rng);
}

/** Carta 12, "Bono de contrato": próxima celda de tipo 'prensaDeportiva' hacia adelante (mod 40). */
function proximaCeldaPrensaDeportiva(posicionActual: number): number {
  for (let pasos = 1; pasos <= 39; pasos++) {
    const indice = (posicionActual + pasos) % 40;
    if (celdaEn(indice).tipo === 'prensaDeportiva') return indice;
  }
  throw new Error('No se encontró ninguna celda de Prensa Deportiva');
}

function aplicarCarta(estado: GameState, jugadorId: string, carta: number, rng: Rng): void {
  const jugador = buscarJugador(estado, jugadorId);

  switch (carta) {
    case 1: // Fichaje bomba
      jugador.descuentoProximaCompra = true;
      break;
    case 2: // Viral en redes
      jugador.presupuesto += 50;
      estado.eventos.push({ tipo: 'pago', jugadorId, monto: 50, concepto: 'cartaPrensa' });
      break;
    case 3: // Escándalo de vestuario
      jugador.saltarProximoTurno = true;
      break;
    case 4: // Lesión de último minuto
      quitarJugadorAleatorio(jugador, rng);
      break;
    case 5: // Descendiste
      entrarADescendido(jugador);
      estado.eventos.push({ tipo: 'entroADescendido', jugadorId, motivo: 'carta' });
      break;
    case 6: // Entrevista exclusiva
      jugador.presupuesto += 25;
      estado.eventos.push({ tipo: 'pago', jugadorId, monto: 25, concepto: 'cartaPrensa' });
      break;
    case 7: // Crisis de resultados
      aplicarPagoObligatorio(estado, jugador, 40);
      estado.eventos.push({ tipo: 'pago', jugadorId, monto: -40, concepto: 'cartaPrensa' });
      break;
    case 8: // Fichaje sorpresa
      if (algunRivalTieneJugadores(estado, jugadorId)) {
        estado.faseTurno = { tipo: 'esperandoEleccionCarta', carta: 8 };
        return;
      }
      break;
    case 9: // Renovación de contrato
      jugador.presupuesto += 35;
      estado.eventos.push({ tipo: 'pago', jugadorId, monto: 35, concepto: 'cartaPrensa' });
      break;
    case 10: // Rumor de salida
      aplicarPagoObligatorio(estado, jugador, 30);
      estado.eventos.push({ tipo: 'pago', jugadorId, monto: -30, concepto: 'cartaPrensa' });
      break;
    case 11: // Portada de revista — ambos efectos: mover Y cobrar el paso.
      jugador.posicionTablero = 0;
      jugador.presupuesto += PRECIO_GO;
      jugador.primeraVueltaCompletada = true;
      estado.eventos.push({ tipo: 'pago', jugadorId, monto: PRECIO_GO, concepto: 'pasoPorGo' });
      break;
    case 12: {
      // Bono de contrato: avanza hasta la próxima celda de Prensa Deportiva,
      // sin cobrar el paso — nunca retrocede (a diferencia de la vieja
      // "Suspensión mediática"), así la animación de ficha del cliente
      // (diff de posicionTablero, siempre hacia adelante) no necesita un
      // caso especial de dirección.
      const nuevaPosicion = proximaCeldaPrensaDeportiva(jugador.posicionTablero);
      jugador.posicionTablero = nuevaPosicion;
      resolverEfectoDeCelda(estado, jugadorId, nuevaPosicion, rng);
      return;
    }
    case 13: {
      // Doble fichaje
      const celda = celdaEn(jugador.posicionTablero);
      if (celda.tipo === 'liga' && celda.ligaId !== undefined) {
        estado.faseTurno = { tipo: 'esperandoEleccionCarta', carta: 13 };
        return;
      }
      break;
    }
    case 14: // Fake news
      aplicarPagoObligatorio(estado, jugador, 20);
      estado.eventos.push({ tipo: 'pago', jugadorId, monto: -20, concepto: 'cartaPrensa' });
      break;
    case 15: // Racha ganadora
      jugador.presupuesto += 60;
      estado.eventos.push({ tipo: 'pago', jugadorId, monto: 60, concepto: 'cartaPrensa' });
      break;
    case 16: // Cambio de agente
      if (jugador.miClub.some((e) => e.tipo === 'jugador')) {
        estado.faseTurno = { tipo: 'esperandoEleccionCarta', carta: 16 };
        return;
      }
      break;
    default:
      throw new Error(`Carta de Prensa Deportiva desconocida: ${carta}`);
  }

  estado.faseTurno = { tipo: 'esperandoTirada' };
}

/** Carta 8, "Fichaje sorpresa": roba un jugador de Mi Club de cualquier rival. */
export function elegirRoboJugador(
  estado: GameState,
  jugadorId: string,
  rivalId: string,
  jugadorObjetivoId: number,
): string | null {
  if (estado.faseTurno.tipo !== 'esperandoEleccionCarta' || estado.faseTurno.carta !== 8) {
    return 'No hay una elección de "Fichaje sorpresa" pendiente';
  }
  if (!esTurnoDe(estado, jugadorId)) {
    return 'No es tu turno';
  }
  const ladron = buscarJugador(estado, jugadorId);
  const rival = buscarJugador(estado, rivalId);
  const indice = rival.miClub.findIndex(
    (e) => e.tipo === 'jugador' && e.jugador.id === jugadorObjetivoId,
  );
  if (indice === -1) {
    return 'Ese jugador no está en el Mi Club de ese rival';
  }
  const [entrada] = rival.miClub.splice(indice, 1);
  if (entrada) ladron.miClub.push(entrada);
  estado.faseTurno = { tipo: 'esperandoTirada' };
  return null;
}

/** Carta 13, "Doble fichaje": compra 2 sobres de la liga de la celda actual, sin costo. */
export function activarDobleFichaje(estado: GameState, jugadorId: string): string | null {
  if (estado.faseTurno.tipo !== 'esperandoEleccionCarta' || estado.faseTurno.carta !== 13) {
    return 'No hay una elección de "Doble fichaje" pendiente';
  }
  if (!esTurnoDe(estado, jugadorId)) {
    return 'No es tu turno';
  }
  const jugador = buscarJugador(estado, jugadorId);
  const celda = celdaEn(jugador.posicionTablero);
  if (celda.tipo !== 'liga' || celda.ligaId === undefined) {
    // No debería ser alcanzable en la práctica: aplicarCarta ya valida esto
    // mismo antes de abrir esta elección. Defensivo — no muta el estado.
    return 'La celda actual no es de liga';
  }
  estado.faseTurno = {
    tipo: 'esperandoEleccionPosicion',
    celdaIndex: celda.indice,
    ligaId: celda.ligaId,
    sobresPendientes: 2,
    abreVentana: false,
  };
  return null;
}

/** Carta 16, "Cambio de agente": cambia un jugador de Mi Club por un sobre nuevo de su misma liga y posición. */
export function elegirCambioDeAgente(
  estado: GameState,
  jugadorId: string,
  jugadorObjetivoId: number,
  rng: Rng,
): string | null {
  if (estado.faseTurno.tipo !== 'esperandoEleccionCarta' || estado.faseTurno.carta !== 16) {
    return 'No hay una elección de "Cambio de agente" pendiente';
  }
  if (!esTurnoDe(estado, jugadorId)) {
    return 'No es tu turno';
  }
  const jugador = buscarJugador(estado, jugadorId);
  const indice = jugador.miClub.findIndex(
    (e) => e.tipo === 'jugador' && e.jugador.id === jugadorObjetivoId,
  );
  if (indice === -1) {
    return 'Ese jugador no está en tu Mi Club';
  }
  const entradaVieja = jugador.miClub[indice];
  if (!entradaVieja || entradaVieja.tipo !== 'jugador') {
    return 'Ese jugador no está en tu Mi Club';
  }

  const { ligaId } = entradaVieja.jugador;
  const posicion = entradaVieja.posicionElegida;
  const pool = poolLigaPosicion(
    estado.catalogo.jugadores,
    estado.pools.jugadoresExtraidos,
    ligaId,
    posicion,
  );
  const nuevo = sortearJugadorLiga(pool, false, rng);
  if (nuevo) {
    jugador.miClub.splice(indice, 1);
    jugador.miClub.push({
      tipo: 'jugador',
      jugador: nuevo,
      origen: { tipo: 'liga', ligaId },
      posicionElegida: posicion,
    });
    marcarJugadorExtraido(estado.pools.jugadoresExtraidos, nuevo.id);
  }
  estado.faseTurno = { tipo: 'esperandoTirada' };
  return null;
}

/** Declina la elección abierta por una carta 8/13/16 sin efecto. */
export function declinarEleccionCarta(estado: GameState, jugadorId: string): string | null {
  if (estado.faseTurno.tipo !== 'esperandoEleccionCarta') {
    return 'No hay una elección de carta pendiente';
  }
  if (!esTurnoDe(estado, jugadorId)) {
    return 'No es tu turno';
  }
  estado.faseTurno = { tipo: 'esperandoTirada' };
  return null;
}
