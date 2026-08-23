import { LIGA_ID, FORMACION_POSICIONES } from '@mut/shared';
import type { Accion, CatalogoDatos } from '@mut/shared';
import { Client, Room as ColyseusRoom } from 'colyseus.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServer } from '../servidor.js';
import {
  crearClubDePrueba,
  crearPoolLigaDePrueba,
  crearTecnicoDePrueba,
  reiniciarContadorDePrueba,
} from '../engine/testing/fixtures.js';
import { MUT_ROOM_NAME } from './MutRoom.js';
import { MutRoomState } from './MutRoomState.js';
import type { EstadoRed } from './proyeccion.js';

const PUERTO = 20000 + Math.floor(Math.random() * 10000);

/**
 * Semilla encontrada por búsqueda offline (probando semillas contra el
 * motor puro, fuera de la Room): con el catálogo de `construirCatalogo()`
 * y el conductor `elegirProximaAccion` de más abajo, produce
 * determinísticamente al menos una oferta real en una subasta y una
 * quiebra forzada vía renegociación repetida — antes de que termine la
 * partida completa (no hace falta llegar a 'finalizado' para este test).
 * Si el catálogo o la heurística del conductor cambian, esta semilla puede
 * dejar de alcanzar ambos hitos y hay que rebuscarla: iterar semillas
 * candidatas llamando a `crearEstadoInicial`/`reducirEstado` directamente
 * (sin red) con esta misma heurística hasta encontrar una que marque
 * ambos flags en `true`.
 */
const SEED = 549;

const POSICIONES_9 = [...FORMACION_POSICIONES];

function construirCatalogo(): CatalogoDatos {
  reiniciarContadorDePrueba();
  return {
    jugadores: [
      ...crearPoolLigaDePrueba(LIGA_ID.MLS, POSICIONES_9, 5),
      ...crearPoolLigaDePrueba(LIGA_ID.ARABIA_SAUDITA, POSICIONES_9, 5),
    ],
    tecnicos: Array.from({ length: 5 }, () => crearTecnicoDePrueba()),
    clubes: Array.from({ length: 2 }, () => crearClubDePrueba()),
  };
}

function crearSondaEstado(room: ColyseusRoom<MutRoomState>) {
  let ultimo: EstadoRed | null = null;
  const listeners = new Set<() => void>();
  room.onStateChange((state) => {
    // Antes de que se junten todos los asientos, `estadoRedJson` todavía
    // está en su valor por defecto (''): la partida no arrancó todavía.
    if (!state.estadoRedJson) return;
    ultimo = JSON.parse(state.estadoRedJson) as EstadoRed;
    for (const l of [...listeners]) l();
  });
  return {
    actual: () => ultimo,
    esperarProximoCambio(): { promesa: Promise<void>; cancelar: () => void } {
      let resolver: () => void = () => {};
      const promesa = new Promise<void>((resolve) => {
        resolver = resolve;
      });
      const l = () => {
        listeners.delete(l);
        resolver();
      };
      listeners.add(l);
      return { promesa, cancelar: () => listeners.delete(l) };
    },
  };
}

/**
 * A diferencia de `crearSondaEstado`, acá esperar "el próximo mensaje" a
 * secas es racy: un broadcast disparado dentro del propio `onJoin` de un
 * cliente puede llegarle a ese mismo socket antes o después de que su
 * `joinOrCreate()` resuelva del lado test — no hay orden garantizado. Por
 * eso se espera por predicado (con chequeo inmediato contra `ultimo` al
 * registrar), no por "el siguiente mensaje que llegue".
 */
function crearSondaMensajes<T>(room: ColyseusRoom<MutRoomState>, tipo: string) {
  let ultimo: T | null = null;
  const listeners = new Set<(valor: T) => void>();
  room.onMessage<T>(tipo, (mensaje) => {
    ultimo = mensaje;
    for (const l of [...listeners]) l(mensaje);
  });
  return {
    actual: () => ultimo,
    esperarQue(predicado: (valor: T) => boolean): Promise<T> {
      if (ultimo !== null && predicado(ultimo)) return Promise.resolve(ultimo);
      return new Promise((resolve) => {
        const l = (valor: T) => {
          if (!predicado(valor)) return;
          listeners.delete(l);
          resolve(valor);
        };
        listeners.add(l);
      });
    },
  };
}

async function enviarAccion(
  room: ColyseusRoom<MutRoomState>,
  sonda: ReturnType<typeof crearSondaEstado>,
  accion: Accion,
): Promise<{ ok: boolean; error?: string }> {
  const { promesa: cambio, cancelar } = sonda.esperarProximoCambio();
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      cancelar();
      resolve({ ok: false, error: 'timeout' });
    }, 5000);
    const offError = room.onMessage('error', (msg: { mensaje: string }) => {
      clearTimeout(timeout);
      cancelar();
      resolve({ ok: false, error: msg.mensaje });
    }) as () => void;
    void cambio.then(() => {
      clearTimeout(timeout);
      offError();
      resolve({ ok: true });
    });
    room.send('accion', accion);
  });
}

/**
 * Conductor determinístico: mismo criterio que el motor puro (sección
 * "Conductor" de `reducer.test.ts`), extendido para (a) ofertar de verdad en
 * una subasta en vez de siempre pasar, y (b) forzar renegociación repetida
 * sobre quien tenga una ventana abierta ajena, hasta quebrarlo.
 */
function elegirProximaAccion(
  estado: EstadoRed,
  flags: { huboOferta: boolean; huboQuiebra: boolean },
): Accion | null {
  const jugadorId = estado.ordenAsientos[estado.turnoActualIndex]!;
  const otroId = jugadorId === 'j1' ? 'j2' : 'j1';
  const otro = estado.jugadores.find((j) => j.id === otroId)!;
  const celdaOtro = estado.celdas[otro.posicionTablero];

  if (
    !otro.quebrado &&
    celdaOtro?.ventanaRenegociacion &&
    celdaOtro.ventanaRenegociacion.compradorId !== otroId &&
    celdaOtro.ventanaRenegociacion.entrada !== null
  ) {
    return { tipo: 'forzarRenegociacion', jugadorId: otroId, celdaIndex: otro.posicionTablero };
  }

  switch (estado.faseTurno.tipo) {
    case 'esperandoTirada': {
      const jugador = estado.jugadores.find((j) => j.id === jugadorId)!;
      if (jugador.enDescendido) return { tipo: 'pagarFianzaDescendido', jugadorId };
      return { tipo: 'tirarDados', jugadorId };
    }
    case 'esperandoDecisionCompra':
      return { tipo: 'comprarSobre', jugadorId };
    case 'esperandoEleccionPosicion':
      return { tipo: 'elegirPosicionSobre', jugadorId, posicion: 'ST' };
    case 'subastaEnCurso': {
      const subasta = estado.faseSubasta!;
      const turnoActual = subasta.ordenParticipantes[subasta.indiceTurnoActual]!;
      const jugadorSubasta = estado.jugadores.find((j) => j.id === turnoActual)!;
      if (!subasta.huboAlgunaOferta && jugadorSubasta.presupuesto > subasta.precioListaOriginal) {
        flags.huboOferta = true;
        return {
          tipo: 'ofertarSubasta',
          jugadorId: turnoActual,
          monto: subasta.precioListaOriginal + 10,
        };
      }
      return { tipo: 'pasarSubasta', jugadorId: turnoActual };
    }
    case 'esperandoEleccionCarta':
      return { tipo: 'declinarEleccionCarta', jugadorId };
  }
}

describe('MutRoom — integración end-to-end', () => {
  let detener: () => Promise<void>;

  beforeAll(async () => {
    const { stop } = await startServer(PUERTO);
    detener = stop;
  });

  afterAll(async () => {
    await detener();
  });

  it('partida de dos clientes reales: preparación, subasta con oferta y quiebra forzada, sin filtrar el catálogo', async () => {
    const catalogo = construirCatalogo();
    const cliente1 = new Client(`ws://localhost:${PUERTO}`);
    const cliente2 = new Client(`ws://localhost:${PUERTO}`);

    const room1 = await cliente1.joinOrCreate<MutRoomState>(
      MUT_ROOM_NAME,
      {
        nombre: 'Ana',
        catalogo,
        configuracion: { totalRondas: 30 },
        cantidadJugadores: 2,
        seed: SEED,
      },
      MutRoomState,
    );
    const room2 = await cliente2.joinOrCreate<MutRoomState>(
      MUT_ROOM_NAME,
      { nombre: 'Beto' },
      MutRoomState,
    );

    const salas: Record<'j1' | 'j2', ColyseusRoom<MutRoomState>> = { j1: room1, j2: room2 };
    const sonda1 = crearSondaEstado(room1);

    // Esperar a que la partida arranque (ambos jugadores unidos).
    await new Promise<void>((resolve) => {
      const chequear = () => {
        if (sonda1.actual()?.faseGlobal) resolve();
      };
      room1.onStateChange(chequear);
      chequear();
    });

    // Fase de selección de club: en orden de turno, uno por jugador.
    for (const [jugadorId, club] of [
      ['j1', catalogo.clubes[0]!],
      ['j2', catalogo.clubes[1]!],
    ] as const) {
      const resultado = await enviarAccion(salas[jugadorId], sonda1, {
        tipo: 'elegirClub',
        jugadorId,
        clubId: club.id,
      });
      if (!resultado.ok) {
        throw new Error(`Selección de club rechazada para ${jugadorId}: ${resultado.error}`);
      }
    }
    expect(sonda1.actual()?.faseGlobal).toBe('preparacion');

    // Fase de preparación: 6 sobres gratis por jugador, en paralelo y sin
    // gateo de turno (cada jugador abre los suyos cuando quiere).
    for (const jugadorId of ['j1', 'j2'] as const) {
      for (let i = 0; i < 6; i++) {
        const resultado = await enviarAccion(salas[jugadorId], sonda1, {
          tipo: 'abrirSobreInicial',
          jugadorId,
        });
        if (!resultado.ok) {
          throw new Error(`Sobre inicial rechazado para ${jugadorId}: ${resultado.error}`);
        }
      }
    }
    expect(sonda1.actual()?.faseGlobal).toBe('tablero');

    const flags = { huboOferta: false, huboQuiebra: false };
    let iteraciones = 0;
    const MAX_ITERACIONES = 400;

    while (iteraciones < MAX_ITERACIONES && !(flags.huboOferta && flags.huboQuiebra)) {
      iteraciones++;
      const estadoActual = sonda1.actual();
      expect(estadoActual).not.toBeNull();
      const accion = elegirProximaAccion(estadoActual!, flags);
      if (!accion) break;
      const sala = salas[accion.jugadorId as 'j1' | 'j2'];
      let resultado = await enviarAccion(sala, sonda1, accion);
      if (!resultado.ok && accion.tipo === 'comprarSobre') {
        // Sin presupuesto para comprar de una: declinar y subastar en su lugar.
        resultado = await enviarAccion(sala, sonda1, {
          tipo: 'declinarYSubastar',
          jugadorId: accion.jugadorId,
        });
      }
      if (!resultado.ok) {
        throw new Error(
          `Acción rechazada inesperadamente: ${JSON.stringify(accion)} -> ${resultado.error}`,
        );
      }
      if (sonda1.actual()?.jugadores.some((j) => j.quebrado)) flags.huboQuiebra = true;
    }

    expect(flags.huboOferta).toBe(true);
    expect(flags.huboQuiebra).toBe(true);

    const estadoFinal = sonda1.actual()!;
    expect(estadoFinal.jugadores.some((j) => j.quebrado)).toBe(true);
    expect(estadoFinal).not.toHaveProperty('catalogo');
    expect(Array.isArray(estadoFinal.pools.jugadoresExtraidos)).toBe(true);

    await room1.leave(true);
    await room2.leave(true);
  }, 30_000);

  it('reconexión: un jugador que se cae puede reingresar y conserva su identidad y el estado de la partida', async () => {
    const catalogo = construirCatalogo();
    const cliente1 = new Client(`ws://localhost:${PUERTO}`);
    const cliente2 = new Client(`ws://localhost:${PUERTO}`);

    const room1 = await cliente1.joinOrCreate<MutRoomState>(
      MUT_ROOM_NAME,
      {
        nombre: 'Caro',
        catalogo,
        configuracion: { totalRondas: 5 },
        cantidadJugadores: 2,
        seed: 1,
      },
      MutRoomState,
    );
    let room2 = await cliente2.joinOrCreate<MutRoomState>(
      MUT_ROOM_NAME,
      { nombre: 'Dario' },
      MutRoomState,
    );

    const sonda1 = crearSondaEstado(room1);
    await new Promise<void>((resolve) => {
      const chequear = () => {
        if (sonda1.actual()?.faseGlobal) resolve();
      };
      room1.onStateChange(chequear);
      chequear();
    });

    // Fase de selección de club: en orden de turno, uno por jugador —
    // recién después arranca 'preparacion' (que el resto del test asume).
    for (const [jugadorId, club] of [
      ['j1', catalogo.clubes[0]!],
      ['j2', catalogo.clubes[1]!],
    ] as const) {
      const resultado = await enviarAccion(jugadorId === 'j1' ? room1 : room2, sonda1, {
        tipo: 'elegirClub',
        jugadorId,
        clubId: club.id,
      });
      if (!resultado.ok) {
        throw new Error(`Selección de club rechazada para ${jugadorId}: ${resultado.error}`);
      }
    }

    const sessionIdOriginal = room2.sessionId;
    const reconnectionToken = room2.reconnectionToken;

    await room2.leave(false);
    // `leave()` del lado del cliente resuelve apenas se cierra el socket —
    // el `onLeave` del lado del servidor (que registra la reconexión vía
    // `allowReconnection`) corre poco después, de forma asíncrona. Un
    // margen chico evita la carrera.
    await new Promise((resolve) => setTimeout(resolve, 200));
    room2 = await cliente2.reconnect<MutRoomState>(reconnectionToken, MutRoomState);
    const sondaIdentidad = crearSondaMensajes<{ jugadorId: string }>(room2, 'identidad');
    const esperaIdentidad = sondaIdentidad.esperarQue((v) => v.jugadorId === 'j2');

    expect(room2.sessionId).toBe(sessionIdOriginal);
    expect(sonda1.actual()?.faseGlobal).toBe('preparacion');
    expect(sonda1.actual()?.jugadores).toHaveLength(2);

    const identidadTrasReconexion = await esperaIdentidad;
    expect(identidadTrasReconexion.jugadorId).toBe('j2');

    const sonda2 = crearSondaEstado(room2);
    const resultado = await enviarAccion(room2, sonda2, {
      tipo: 'abrirSobreInicial',
      jugadorId: 'j2',
    });
    expect(resultado.ok).toBe(true);

    await room1.leave(true);
    await room2.leave(true);
  });

  it('intercambio: se propone y acepta entre 2 clientes reales, sin importar el turno', async () => {
    const catalogo = construirCatalogo();
    const cliente1 = new Client(`ws://localhost:${PUERTO}`);
    const cliente2 = new Client(`ws://localhost:${PUERTO}`);

    const room1 = await cliente1.joinOrCreate<MutRoomState>(
      MUT_ROOM_NAME,
      {
        nombre: 'Ana',
        catalogo,
        configuracion: { totalRondas: 5 },
        cantidadJugadores: 2,
        seed: 7,
      },
      MutRoomState,
    );
    const room2 = await cliente2.joinOrCreate<MutRoomState>(
      MUT_ROOM_NAME,
      { nombre: 'Beto' },
      MutRoomState,
    );
    const salas: Record<'j1' | 'j2', ColyseusRoom<MutRoomState>> = { j1: room1, j2: room2 };
    const sonda1 = crearSondaEstado(room1);

    await new Promise<void>((resolve) => {
      const chequear = () => {
        if (sonda1.actual()?.faseGlobal) resolve();
      };
      room1.onStateChange(chequear);
      chequear();
    });

    for (const [jugadorId, club] of [
      ['j1', catalogo.clubes[0]!],
      ['j2', catalogo.clubes[1]!],
    ] as const) {
      const resultado = await enviarAccion(salas[jugadorId], sonda1, {
        tipo: 'elegirClub',
        jugadorId,
        clubId: club.id,
      });
      if (!resultado.ok) {
        throw new Error(`Selección de club rechazada para ${jugadorId}: ${resultado.error}`);
      }
    }
    for (const jugadorId of ['j1', 'j2'] as const) {
      for (let i = 0; i < 6; i++) {
        const resultado = await enviarAccion(salas[jugadorId], sonda1, {
          tipo: 'abrirSobreInicial',
          jugadorId,
        });
        if (!resultado.ok) {
          throw new Error(`Sobre inicial rechazado para ${jugadorId}: ${resultado.error}`);
        }
      }
    }
    expect(sonda1.actual()?.faseGlobal).toBe('tablero');

    // El turno global es de j1 (índice 0) — j2 propone igual, sin ser su turno.
    expect(sonda1.actual()?.ordenAsientos[sonda1.actual()!.turnoActualIndex]).toBe('j1');

    const propuesta = await enviarAccion(room2, sonda1, {
      tipo: 'proponerIntercambio',
      jugadorId: 'j2',
      paraId: 'j1',
      ofreceDinero: 50,
      ofreceEntradas: [],
      pideDinero: 0,
      pideEntradas: [],
    });
    if (!propuesta.ok) {
      throw new Error(`Propuesta de intercambio rechazada: ${propuesta.error}`);
    }
    expect(sonda1.actual()?.intercambios).toHaveLength(1);
    const propuestaId = sonda1.actual()!.intercambios[0]!.id;

    const j2AntesDeAceptar = sonda1.actual()!.jugadores.find((j) => j.id === 'j2')!.presupuesto;
    const j1AntesDeAceptar = sonda1.actual()!.jugadores.find((j) => j.id === 'j1')!.presupuesto;

    const aceptacion = await enviarAccion(room1, sonda1, {
      tipo: 'aceptarIntercambio',
      jugadorId: 'j1',
      propuestaId,
    });
    if (!aceptacion.ok) {
      throw new Error(`Aceptación de intercambio rechazada: ${aceptacion.error}`);
    }

    const estadoFinal = sonda1.actual()!;
    expect(estadoFinal.intercambios).toHaveLength(0);
    expect(estadoFinal.jugadores.find((j) => j.id === 'j2')!.presupuesto).toBe(
      j2AntesDeAceptar - 50,
    );
    expect(estadoFinal.jugadores.find((j) => j.id === 'j1')!.presupuesto).toBe(
      j1AntesDeAceptar + 50,
    );

    await room1.leave(true);
    await room2.leave(true);
  });

  it('lobby: un jugador que se desconecta antes de arrancar la partida sale de la lista transmitida', async () => {
    const catalogo = construirCatalogo();
    const cliente1 = new Client(`ws://localhost:${PUERTO}`);
    const cliente2 = new Client(`ws://localhost:${PUERTO}`);

    // cantidadJugadores: 3 para que la partida nunca arranque con solo
    // Ana + Beto — necesitamos quedarnos en la fase de lobby.
    const room1 = await cliente1.joinOrCreate<MutRoomState>(
      MUT_ROOM_NAME,
      { nombre: 'Ana', catalogo, configuracion: { totalRondas: 5 }, cantidadJugadores: 3, seed: 1 },
      MutRoomState,
    );
    const sondaLobby = crearSondaMensajes<{ sessionId: string; nombre: string }[]>(
      room1,
      'lobby:jugadores',
    );

    const esperaListaConBeto = sondaLobby.esperarQue((lista) =>
      lista.some((j) => j.nombre === 'Beto'),
    );
    const room2 = await cliente2.joinOrCreate<MutRoomState>(
      MUT_ROOM_NAME,
      { nombre: 'Beto' },
      MutRoomState,
    );
    const listaConBeto = await esperaListaConBeto;
    expect(listaConBeto.map((j) => j.nombre).sort()).toEqual(['Ana', 'Beto']);

    const esperaListaSinBeto = sondaLobby.esperarQue(
      (lista) => !lista.some((j) => j.nombre === 'Beto'),
    );
    await room2.leave(true);
    const listaSinBeto = await esperaListaSinBeto;

    expect(listaSinBeto).toHaveLength(1);
    expect(listaSinBeto[0]).toMatchObject({ sessionId: room1.sessionId, nombre: 'Ana' });
    // La partida nunca arrancó (solo 2 de los 3 jugadores requeridos).
    expect(room1.state.estadoRedJson).toBeFalsy();

    await room1.leave(true);
  });
});
