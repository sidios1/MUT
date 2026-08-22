import { LIGA_ID, FORMACION_POSICIONES, MAPEO_SLOT_POSICION, SLOTS_ARMADO } from '@mut/shared';
import type { Accion, CatalogoDatos, SlotArmado } from '@mut/shared';
import { Client, Room as ColyseusRoom } from 'colyseus.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServer } from '../servidor.js';
import {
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
  await esperarEstadoQue(sonda1, (e) => Boolean(e.faseGlobal));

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
  return { room1, room2, salas, sonda1 };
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
});
