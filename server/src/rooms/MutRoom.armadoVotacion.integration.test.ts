import { LIGA_ID, FORMACION_POSICIONES, MAPEO_SLOT_POSICION, SLOTS_ARMADO } from '@mut/shared';
import type { Accion, CatalogoDatos, SlotArmado } from '@mut/shared';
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

const PUERTO = 30000 + Math.floor(Math.random() * 10000);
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

/**
 * Mismo patrón de sondas basadas en predicado que `MutRoom.integration.test.ts`
 * (esperar "el siguiente mensaje" a secas es racy — ver comentario ahí) —
 * duplicado acá porque no hay un módulo de test-utils compartido todavía.
 */
function crearSondaEstado(room: ColyseusRoom<MutRoomState>) {
  let ultimo: EstadoRed | null = null;
  const listeners = new Set<() => void>();
  room.onStateChange((state) => {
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

async function esperarEstadoQue(
  sonda: ReturnType<typeof crearSondaEstado>,
  predicado: (estado: EstadoRed) => boolean,
  timeoutMs = 15_000,
): Promise<EstadoRed> {
  const yaEsta = sonda.actual();
  if (yaEsta && predicado(yaEsta)) return yaEsta;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error('timeout esperando una condición de estado'));
    }, timeoutMs);
    const intentar = (): void => {
      const estado = sonda.actual();
      if (estado && predicado(estado)) {
        clearTimeout(timeout);
        resolve(estado);
        return;
      }
      void sonda.esperarProximoCambio().promesa.then(intentar);
    };
    intentar();
  });
}

/**
 * Mismo patrón de sondas basadas en predicado que `crearSondaEstado`/
 * `esperarEstadoQue` arriba, pero para mensajes dirigidos (`room.onMessage`)
 * en vez de cambios de estado — necesario para no depender de en qué
 * momento se engancha `onMessage` respecto a cuándo el servidor ya mandó
 * el mensaje (ver comentario en `crearPartidaHastaArmado` sobre por qué
 * esta sonda se crea ahí, apenas se une el jugador, y no en el test).
 */
function crearSondaMensajes<T>(room: ColyseusRoom<MutRoomState>, tipo: string) {
  const mensajes: T[] = [];
  const listeners = new Set<() => void>();
  room.onMessage(tipo, (msg: T) => {
    mensajes.push(msg);
    for (const l of [...listeners]) l();
  });
  return {
    todos: (): T[] => mensajes,
    esperarProximoMensaje(): Promise<void> {
      return new Promise((resolve) => {
        const l = (): void => {
          listeners.delete(l);
          resolve();
        };
        listeners.add(l);
      });
    },
  };
}

async function esperarCantidadDeMensajes<T>(
  sonda: ReturnType<typeof crearSondaMensajes<T>>,
  cantidadMinima: number,
  timeoutMs = 5000,
): Promise<T[]> {
  if (sonda.todos().length >= cantidadMinima) return sonda.todos();
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`timeout esperando ${cantidadMinima} mensaje(s) de tipo esperado`));
    }, timeoutMs);
    const intentar = (): void => {
      if (sonda.todos().length >= cantidadMinima) {
        clearTimeout(timeout);
        resolve(sonda.todos());
        return;
      }
      void sonda.esperarProximoMensaje().then(intentar);
    };
    intentar();
  });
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

/** Conductor determinístico simple (sin subasta con oferta real ni renegociación) — alcanza para llegar rápido a 'armado' con totalRondas chico. */
function elegirAccionSimple(estado: EstadoRed): Accion {
  const jugadorId = estado.ordenAsientos[estado.turnoActualIndex]!;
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
      return { tipo: 'pasarSubasta', jugadorId: turnoActual };
    }
    case 'esperandoEleccionCarta':
      return { tipo: 'declinarEleccionCarta', jugadorId };
  }
}

/** Asigna cada carta del `miClub` recibido al primer slot compatible libre — contenido real no controlado por el test (depende del RNG del tablero). */
async function asignarTodoLoPosible(
  sala: ColyseusRoom<MutRoomState>,
  sonda: ReturnType<typeof crearSondaEstado>,
  jugadorId: string,
  miClub: EstadoRed['jugadores'][number]['miClub'],
): Promise<void> {
  const usados = new Set<SlotArmado>();
  for (const entrada of miClub) {
    let slotElegido: SlotArmado | null = null;
    if (entrada.tipo === 'tecnico') {
      if (!usados.has('TECNICO')) slotElegido = 'TECNICO';
    } else {
      for (const slot of SLOTS_ARMADO) {
        if (slot === 'TECNICO' || usados.has(slot)) continue;
        if (MAPEO_SLOT_POSICION[slot] === entrada.posicionElegida) {
          slotElegido = slot;
          break;
        }
      }
    }
    if (!slotElegido) continue;
    usados.add(slotElegido);
    const referenciaEntrada =
      entrada.tipo === 'tecnico'
        ? ({ tipo: 'tecnico', tecnicoId: entrada.tecnico.id } as const)
        : ({ tipo: 'jugador', jugadorId: entrada.jugador.id } as const);
    const resultado = await enviarAccion(sala, sonda, {
      tipo: 'asignarSlotArmado',
      jugadorId,
      slot: slotElegido,
      entrada: referenciaEntrada,
    });
    if (!resultado.ok) {
      throw new Error(`asignarSlotArmado rechazado para ${jugadorId}: ${resultado.error}`);
    }
  }
}

async function crearPartidaHastaArmado(
  seed: number,
  minutosArmado: number,
): Promise<{
  room1: ColyseusRoom<MutRoomState>;
  room2: ColyseusRoom<MutRoomState>;
  salas: Record<'j1' | 'j2', ColyseusRoom<MutRoomState>>;
  sonda1: ReturnType<typeof crearSondaEstado>;
  sondaMensajesJ2: ReturnType<typeof crearSondaMensajes<{ asignaciones: Record<string, unknown> }>>;
}> {
  const catalogo = construirCatalogo();
  const cliente1 = new Client(`ws://localhost:${PUERTO}`);
  const cliente2 = new Client(`ws://localhost:${PUERTO}`);

  const room1 = await cliente1.joinOrCreate<MutRoomState>(
    MUT_ROOM_NAME,
    {
      nombre: 'Ana',
      catalogo,
      configuracion: { totalRondas: 1, minutosArmado },
      cantidadJugadores: 2,
      seed,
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
  // Enganchada acá, apenas se une j2 y antes de cualquier avance de fase —
  // el servidor manda 'armado:misAsignaciones' a TODOS los clientes en cada
  // sincronizarEstado() (incluida la transición inicial a 'armado'), así que
  // engancharla más tarde (p.ej. recién en el test que la necesita) es racy:
  // ese mensaje inicial puede llegar antes de que el test tenga listener.
  const sondaMensajesJ2 = crearSondaMensajes<{ asignaciones: Record<string, unknown> }>(
    room2,
    'armado:misAsignaciones',
  );
  await esperarEstadoQue(sonda1, (e) => Boolean(e.faseGlobal));

  // Selección de club: en orden de turno, uno por jugador.
  for (const [jugadorId, club] of [
    ['j1', catalogo.clubes[0]!],
    ['j2', catalogo.clubes[1]!],
  ] as const) {
    const r = await enviarAccion(salas[jugadorId], sonda1, {
      tipo: 'elegirClub',
      jugadorId,
      clubId: club.id,
    });
    if (!r.ok) throw new Error(`selección de club rechazada para ${jugadorId}: ${r.error}`);
  }

  // Preparación: 6 sobres gratis por jugador, en paralelo.
  for (const jugadorId of ['j1', 'j2'] as const) {
    for (let i = 0; i < 6; i++) {
      const r = await enviarAccion(salas[jugadorId], sonda1, {
        tipo: 'abrirSobreInicial',
        jugadorId,
      });
      if (!r.ok) throw new Error(`sobre inicial rechazado para ${jugadorId}: ${r.error}`);
    }
  }
  expect(sonda1.actual()?.faseGlobal).toBe('tablero');

  // Tablero: con totalRondas=1, una vuelta de mesa alcanza para llegar a 'armado'.
  let iteraciones = 0;
  while (sonda1.actual()?.faseGlobal === 'tablero' && iteraciones < 500) {
    iteraciones++;
    const accion = elegirAccionSimple(sonda1.actual()!);
    const sala = salas[accion.jugadorId as 'j1' | 'j2'];
    let resultado = await enviarAccion(sala, sonda1, accion);
    if (!resultado.ok && accion.tipo === 'comprarSobre') {
      resultado = await enviarAccion(sala, sonda1, {
        tipo: 'declinarYSubastar',
        jugadorId: accion.jugadorId,
      });
    }
    if (!resultado.ok) {
      throw new Error(
        `acción rechazada inesperadamente: ${JSON.stringify(accion)} -> ${resultado.error}`,
      );
    }
  }

  expect(sonda1.actual()?.faseGlobal).toBe('armado');
  return { room1, room2, salas, sonda1, sondaMensajesJ2 };
}

describe('MutRoom — armado y votación (sección 7)', () => {
  let detener: () => Promise<void>;

  beforeAll(async () => {
    const { stop } = await startServer(PUERTO);
    detener = stop;
  });

  afterAll(async () => {
    await detener();
  });

  it('la fase de tablero dispara "armado" sola, un timer real de Colyseus la cierra sin ninguna acción de cliente, y la votación termina la partida', async () => {
    // minutosArmado fraccionario: 0.05min = 3s reales, para no esperar 5 minutos en CI.
    const { room1, room2, salas, sonda1 } = await crearPartidaHastaArmado(1, 0.05);
    const deadlineInicial = sonda1.actual()!.armado!.deadline;
    expect(deadlineInicial).toBeGreaterThan(Date.now());

    // Cada jugador arma lo que le tocó (contenido real, no controlado por
    // este test) — sin marcar "Listo": se deja que el timer real dispare
    // la transición solo, sin ninguna acción de cliente asociada.
    const estadoArmado = sonda1.actual()!;
    for (const jugadorId of ['j1', 'j2'] as const) {
      const jugador = estadoArmado.jugadores.find((j) => j.id === jugadorId)!;
      await asignarTodoLoPosible(salas[jugadorId], sonda1, jugadorId, jugador.miClub);
    }

    // Si las asignaciones de ambos jugadores no comparten ningún slot
    // (posible según qué cartas les tocaron al azar), las 12 categorías
    // quedan auto-resueltas apenas se crea la votación y el motor decide
    // el resultado final en el mismo tick — el cliente puede nunca llegar
    // a ver un estado intermedio en 'votacion'. Por eso se espera
    // cualquiera de las dos, no solo 'votacion'.
    const estadoTrasTimer = await esperarEstadoQue(
      sonda1,
      (e) => e.faseGlobal === 'votacion' || e.faseGlobal === 'finalizado',
    );
    expect(estadoTrasTimer.armado).toBeNull();
    expect(estadoTrasTimer.votacion).not.toBeNull();

    // Votación: en cada categoría/desempate abierto, todos votan por el
    // primer candidato disponible — no importa quién gane, lo que se
    // verifica es que la partida se cierra sola vía voto.
    let vueltas = 0;
    while (sonda1.actual()?.faseGlobal === 'votacion' && vueltas < 300) {
      vueltas++;
      const estado = sonda1.actual()!;
      const votacion = estado.votacion!;
      let accion: Accion | null = null;

      if (votacion.desempateFinal) {
        const desempate = votacion.desempateFinal;
        const jugadorId = estado.ordenAsientos.find((id) => desempate.votos[id] === undefined);
        if (jugadorId) {
          accion = { tipo: 'votarDesempateFinal', jugadorId, candidatoId: desempate.empatados[0]! };
        }
      } else {
        const categoria = votacion.categorias.find(
          (c) => c.ganadorId === null && c.candidatos.length > 0,
        );
        if (categoria) {
          const jugadorId = estado.ordenAsientos.find((id) => categoria.votos[id] === undefined);
          if (jugadorId) {
            accion = {
              tipo: 'votarCategoria',
              jugadorId,
              slot: categoria.slot,
              candidatoId: categoria.candidatos[0]!,
            };
          }
        }
      }

      if (!accion) break; // nada más por votar — el motor ya debería haber cerrado la partida solo
      const sala = salas[accion.jugadorId as 'j1' | 'j2'];
      const resultado = await enviarAccion(sala, sonda1, accion);
      if (!resultado.ok) {
        throw new Error(
          `voto rechazado inesperadamente: ${JSON.stringify(accion)} -> ${resultado.error}`,
        );
      }
    }

    const estadoFinal = sonda1.actual()!;
    expect(estadoFinal.faseGlobal).toBe('finalizado');
    expect(estadoFinal.votacion?.ganadorFinalId).not.toBeNull();
    expect(estadoFinal.ordenAsientos).toContain(estadoFinal.votacion!.ganadorFinalId);

    await room1.leave(true);
    await room2.leave(true);
  }, 30_000);

  it('marcarListoArmado por sockets reales: si todos confirman, se pasa a votación sin esperar el timer', async () => {
    // minutosArmado deliberadamente grande: si el "todos listos" no
    // funcionara y el test dependiera del timer, se colgaría hasta el
    // timeout del test en vez de pasar por casualidad.
    const { room1, room2, salas, sonda1 } = await crearPartidaHastaArmado(2, 5);

    for (const jugadorId of ['j1', 'j2'] as const) {
      const resultado = await enviarAccion(salas[jugadorId], sonda1, {
        tipo: 'marcarListoArmado',
        jugadorId,
      });
      if (!resultado.ok) throw new Error(`marcarListoArmado rechazado: ${resultado.error}`);
    }

    expect(sonda1.actual()?.faseGlobal).toBe('votacion');

    await room1.leave(true);
    await room2.leave(true);
  }, 30_000);

  it('privacidad: la carta real que j1 pone en un slot nunca sale por estadoRedJson (ni para j1 ni para j2) ni por el mensaje privado de j2', async () => {
    const { room1, room2, salas, sonda1, sondaMensajesJ2 } = await crearPartidaHastaArmado(3, 5);

    const estadoArmado = sonda1.actual()!;
    const miClubJ1 = estadoArmado.jugadores.find((j) => j.id === 'j1')!.miClub;
    const primeraEntrada = miClubJ1.find(
      (e): e is Extract<(typeof miClubJ1)[number], { tipo: 'jugador' }> => e.tipo === 'jugador',
    );
    if (!primeraEntrada) throw new Error('el catálogo de prueba no tiene jugadores de cancha');
    const slot = SLOTS_ARMADO.find(
      (s) => s !== 'TECNICO' && MAPEO_SLOT_POSICION[s] === primeraEntrada.posicionElegida,
    );
    if (!slot) throw new Error('sin slot compatible con la posición sorteada');

    // j2 escucha su propio canal privado desde que se une (sondaMensajesJ2,
    // enganchada dentro de crearPartidaHastaArmado) — si alguna vez trajera
    // la carta de j1, esta prueba lo detecta. Se toma la cuenta ya recibida
    // hasta acá (al menos el mensaje inicial de la transición a 'armado')
    // como base para esperar, después, el mensaje puntual que dispara la
    // asignación de j1.
    const cantidadPrevia = sondaMensajesJ2.todos().length;

    const referenciaReal = { tipo: 'jugador' as const, jugadorId: primeraEntrada.jugador.id };
    const mensajePrivadoJ1 = new Promise<{ asignaciones: Record<string, unknown> }>((resolve) => {
      const off = room1.onMessage(
        'armado:misAsignaciones',
        (msg: { asignaciones: Record<string, unknown> }) => {
          if (msg.asignaciones[slot]) {
            off();
            resolve(msg);
          }
        },
      ) as () => void;
    });

    const resultado = await enviarAccion(salas.j1, sonda1, {
      tipo: 'asignarSlotArmado',
      jugadorId: 'j1',
      slot,
      entrada: referenciaReal,
    });
    if (!resultado.ok) throw new Error(`asignación rechazada: ${resultado.error}`);

    // 1. El propio socket de j1 SÍ recibe la carta real (mensaje privado).
    const privadoJ1 = await mensajePrivadoJ1;
    expect(privadoJ1.asignaciones[slot]).toEqual(referenciaReal);

    // 2. El campo sincronizado (estadoRedJson, igual para todos los
    //    clientes) nunca trae esa referencia real — server-verificado, no
    //    un filtro de UI: cualquiera que lea `room.state` directo (p.ej.
    //    devtools) tampoco puede reconstruirla.
    const estadoTrasAsignar = sonda1.actual()!;
    expect(estadoTrasAsignar.armado!.asignaciones.j1![slot]).not.toEqual(referenciaReal);
    // Acotado a `asignaciones` (no a todo `armado`): `armado.deadline` es un
    // epoch ms crudo (`shared/src/types/game.ts`) y un `toContain` de string
    // sobre el objeto completo puede matchear por casualidad contra sus
    // dígitos — falso positivo sin relación con una fuga real, ya que
    // `asignaciones` es la única parte que podría llevar la referencia real.
    expect(JSON.stringify(estadoTrasAsignar.armado!.asignaciones)).not.toContain(
      String(referenciaReal.jugadorId),
    );

    // 3. j2 nunca ve la carta de j1 por su propio canal privado — cada
    //    mensaje que le llegó solo pudo reflejar SU miClub (vacío acá).
    //    Se espera explícitamente el mensaje que la asignación de j1 acaba
    //    de disparar (sincronizarEstado() manda 'armado:misAsignaciones' a
    //    TODOS los clientes, no solo a j1) en vez de leer la lista de
    //    inmediato — confiar en que "ya debe haber llegado" es exactamente
    //    el patrón racy que este test tenía antes.
    const mensajesPrivadosJ2 = await esperarCantidadDeMensajes(sondaMensajesJ2, cantidadPrevia + 1);
    expect(mensajesPrivadosJ2.length).toBeGreaterThan(0);
    for (const msg of mensajesPrivadosJ2) {
      expect(JSON.stringify(msg)).not.toContain(String(referenciaReal.jugadorId));
    }

    await room1.leave(true);
    await room2.leave(true);
  }, 15_000);
});
