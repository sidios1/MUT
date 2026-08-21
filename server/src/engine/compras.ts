import { LIGAS_PRINCIPALES, type GameState, type PosicionFormacion } from '@mut/shared';
import { buscarJugador, esTurnoDe } from './bankruptcy.js';
import { celdaEn, esCeldaMasCaraDeLiga } from './board.js';
import {
  marcarJugadorExtraido,
  marcarTecnicoExtraido,
  poolLigaPosicion,
  poolRestoDelMundo,
  poolTecnicos,
  primeraPosicionElegible,
  sortearJugadorLiga,
  sortearJugadorRestoDelMundo,
  sortearTecnico,
} from './pools.js';
import type { Rng } from './rng.js';

/**
 * Ejecuta el efecto de "obtener el contenido" de una celda ya pagada (por
 * compra directa o por ganar la subasta): liga -> pasa a elección de
 * posición; Resto del Mundo/Técnicos -> sorteo inmediato, sin elección.
 * Si `abreVentana` es true, abre la ventana de renegociación forzada
 * (solo aplica a compra directa, nunca a subasta — sección 3).
 */
export function resolverCompra(
  estado: GameState,
  celdaIndex: number,
  compradorId: string,
  rng: Rng,
  opciones: { abreVentana: boolean; precioPagado: number },
): void {
  const celda = celdaEn(celdaIndex);

  if (opciones.abreVentana) {
    estado.celdas[celdaIndex] = {
      ventanaRenegociacion: {
        compradorId,
        precioUltimoPagado: opciones.precioPagado,
        entrada: null,
      },
    };
  }

  if (celda.tipo === 'liga') {
    estado.faseTurno = {
      tipo: 'esperandoEleccionPosicion',
      celdaIndex,
      ligaId: celda.ligaId as number,
      sobresPendientes: 1,
      abreVentana: opciones.abreVentana,
    };
    return;
  }

  if (celda.tipo === 'restoDelMundo') {
    const pool = poolRestoDelMundo(
      estado.catalogo.jugadores,
      estado.pools.jugadoresExtraidos,
      LIGAS_PRINCIPALES,
    );
    const jugadorSorteado = sortearJugadorRestoDelMundo(pool, rng);
    if (jugadorSorteado) {
      const comprador = buscarJugador(estado, compradorId);
      comprador.miClub.push({
        tipo: 'jugador',
        jugador: jugadorSorteado,
        origen: { tipo: 'restoDelMundo' },
        posicionElegida: primeraPosicionElegible(jugadorSorteado),
      });
      marcarJugadorExtraido(estado.pools.jugadoresExtraidos, jugadorSorteado.id);
      asignarEntradaVentana(estado, celdaIndex, { tipo: 'jugador', jugadorId: jugadorSorteado.id });
    } else {
      cancelarVentanaSinCarta(estado, celdaIndex);
    }
    estado.faseTurno = { tipo: 'esperandoTirada' };
    return;
  }

  if (celda.tipo === 'tecnicos') {
    const pool = poolTecnicos(estado.catalogo.tecnicos, estado.pools.tecnicosExtraidos);
    const tecnicoSorteado = sortearTecnico(pool, rng);
    if (tecnicoSorteado) {
      const comprador = buscarJugador(estado, compradorId);
      comprador.miClub.push({ tipo: 'tecnico', tecnico: tecnicoSorteado });
      marcarTecnicoExtraido(estado.pools.tecnicosExtraidos, tecnicoSorteado.id);
      asignarEntradaVentana(estado, celdaIndex, { tipo: 'tecnico', tecnicoId: tecnicoSorteado.id });
    } else {
      cancelarVentanaSinCarta(estado, celdaIndex);
    }
    estado.faseTurno = { tipo: 'esperandoTirada' };
  }
}

function asignarEntradaVentana(
  estado: GameState,
  celdaIndex: number,
  entrada: { tipo: 'jugador'; jugadorId: number } | { tipo: 'tecnico'; tecnicoId: number },
): void {
  const celdaEstado = estado.celdas[celdaIndex];
  if (celdaEstado?.ventanaRenegociacion) {
    celdaEstado.ventanaRenegociacion.entrada = entrada;
  }
}

/** Pool agotado tras haber pagado: no hay nada que renegociar, se cancela la ventana. */
function cancelarVentanaSinCarta(estado: GameState, celdaIndex: number): void {
  const celdaEstado = estado.celdas[celdaIndex];
  if (celdaEstado) celdaEstado.ventanaRenegociacion = null;
}

/**
 * Compra directa (sección 3): descuenta el precio de lista (mitad si hay
 * descuento de "Fichaje bomba" activo), rechaza sin cambiar el estado si no
 * alcanza el presupuesto (no es un pago obligatorio, así que nunca dispara
 * quiebra), y abre la ventana de renegociación forzada.
 */
export function comprarSobre(estado: GameState, jugadorId: string, rng: Rng): string | null {
  if (estado.faseTurno.tipo !== 'esperandoDecisionCompra') {
    return 'No hay una decisión de compra pendiente';
  }
  if (!esTurnoDe(estado, jugadorId)) {
    return 'No es tu turno';
  }
  const celdaIndex = estado.faseTurno.celdaIndex;
  const celda = celdaEn(celdaIndex);
  const comprador = buscarJugador(estado, jugadorId);

  const precioBase = celda.precio ?? 0;
  const precio = comprador.descuentoProximaCompra ? precioBase / 2 : precioBase;

  if (comprador.presupuesto < precio) {
    return 'Presupuesto insuficiente para comprar este sobre';
  }

  comprador.presupuesto -= precio;
  if (comprador.descuentoProximaCompra) comprador.descuentoProximaCompra = false;
  estado.eventos.push({ tipo: 'compra', jugadorId, celdaIndex, precio });

  resolverCompra(estado, celdaIndex, jugadorId, rng, { abreVentana: true, precioPagado: precio });
  return null;
}

/**
 * Segundo paso de una compra en celda de liga (o de la carta "Doble
 * fichaje", que reutiliza este mismo handler con `sobresPendientes: 2`):
 * el comprador elige la posición y se ejecuta el sorteo.
 */
export function elegirPosicionSobre(
  estado: GameState,
  jugadorId: string,
  posicion: PosicionFormacion,
  rng: Rng,
): string | null {
  if (estado.faseTurno.tipo !== 'esperandoEleccionPosicion') {
    return 'No hay una elección de posición pendiente';
  }
  if (!esTurnoDe(estado, jugadorId)) {
    return 'No es tu turno';
  }
  const { celdaIndex, ligaId, sobresPendientes, abreVentana } = estado.faseTurno;

  const pool = poolLigaPosicion(
    estado.catalogo.jugadores,
    estado.pools.jugadoresExtraidos,
    ligaId,
    posicion,
  );
  const esMasCara = esCeldaMasCaraDeLiga(celdaIndex);
  const jugadorSorteado = sortearJugadorLiga(pool, esMasCara, rng);

  if (jugadorSorteado) {
    const comprador = buscarJugador(estado, jugadorId);
    comprador.miClub.push({
      tipo: 'jugador',
      jugador: jugadorSorteado,
      origen: { tipo: 'liga', ligaId },
      posicionElegida: posicion,
    });
    marcarJugadorExtraido(estado.pools.jugadoresExtraidos, jugadorSorteado.id);
    if (abreVentana)
      asignarEntradaVentana(estado, celdaIndex, { tipo: 'jugador', jugadorId: jugadorSorteado.id });
  } else if (abreVentana) {
    // Una compra directa real (sobresPendientes siempre es 1 en este caso,
    // "Doble fichaje" nunca abre ventana) que resultó sin sobre disponible:
    // no hay nada que renegociar, se cancela la ventana.
    cancelarVentanaSinCarta(estado, celdaIndex);
  }

  const restantes = sobresPendientes - 1;
  estado.faseTurno =
    restantes > 0
      ? {
          tipo: 'esperandoEleccionPosicion',
          celdaIndex,
          ligaId,
          sobresPendientes: restantes,
          abreVentana,
        }
      : { tipo: 'esperandoTirada' };
  return null;
}
