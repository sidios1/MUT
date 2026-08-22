import { describe, expect, it } from 'vitest';
import type { EstadoArmado, EventoLog } from '@mut/shared';
import { crearEstadoDePrueba } from '../engine/testing/estado.js';
import { proyectarEstadoRed } from './proyeccion.js';

describe('proyectarEstadoRed', () => {
  it('recorta eventos a los últimos 3, preservando el orden cronológico', () => {
    const eventos: EventoLog[] = Array.from({ length: 5 }, (_, i) => ({
      tipo: 'tirada',
      jugadorId: `j${i + 1}`,
      dado1: 3,
      dado2: 4,
    }));
    const estado = crearEstadoDePrueba({ eventos });

    const red = proyectarEstadoRed(estado);

    expect(red.eventos).toEqual([
      { tipo: 'tirada', jugadorId: 'j3', dado1: 3, dado2: 4 },
      { tipo: 'tirada', jugadorId: 'j4', dado1: 3, dado2: 4 },
      { tipo: 'tirada', jugadorId: 'j5', dado1: 3, dado2: 4 },
    ]);
  });

  it('con 3 o menos eventos no recorta nada', () => {
    const eventos: EventoLog[] = [{ tipo: 'tirada', jugadorId: 'j1', dado1: 2, dado2: 6 }];
    const estado = crearEstadoDePrueba({ eventos });

    const red = proyectarEstadoRed(estado);

    expect(red.eventos).toEqual(eventos);
  });

  it('no incluye catalogo, y convierte los pools de Set a array', () => {
    const estado = crearEstadoDePrueba();
    estado.pools.jugadoresExtraidos.add(42);

    const red = proyectarEstadoRed(estado) as unknown as Record<string, unknown>;

    expect(red.catalogo).toBeUndefined();
    expect((red.pools as { jugadoresExtraidos: number[] }).jugadoresExtraidos).toEqual([42]);
  });

  it('sección 7: redacta la carta real de armado.asignaciones para todos, sin revelar qué carta hay en cada slot', () => {
    const armado: EstadoArmado = {
      deadline: 12345,
      asignaciones: {
        j1: { DC: { tipo: 'jugador', jugadorId: 77 }, TECNICO: { tipo: 'tecnico', tecnicoId: 3 } },
        j2: {},
      },
      listos: { j1: false, j2: true },
    };
    const estado = crearEstadoDePrueba({ faseGlobal: 'armado', armado });

    const red = proyectarEstadoRed(estado);

    // Los slots ocupados siguen visibles (marcados), pero ninguna referencia
    // real (jugadorId/tecnicoId reales) sale de este campo — la carta
    // verdadera viaja solo por el mensaje privado de MutRoom.
    expect(red.armado!.asignaciones.j1).toEqual({
      DC: { tipo: 'tecnico', tecnicoId: -1 },
      TECNICO: { tipo: 'tecnico', tecnicoId: -1 },
    });
    expect(red.armado!.asignaciones.j2).toEqual({});
    // deadline/listos no son sensibles y viajan intactos.
    expect(red.armado!.deadline).toBe(12345);
    expect(red.armado!.listos).toEqual({ j1: false, j2: true });
  });

  it('sección 7: dos proyecciones con distintas cartas asignadas producen JSON distinto (Colyseus no manda un patch si el string es idéntico)', () => {
    const base: EstadoArmado = {
      deadline: 1,
      asignaciones: { j1: {} },
      listos: { j1: false },
    };
    const estadoVacio = crearEstadoDePrueba({ faseGlobal: 'armado', armado: base });
    const estadoConCarta = crearEstadoDePrueba({
      faseGlobal: 'armado',
      armado: { ...base, asignaciones: { j1: { DC: { tipo: 'jugador', jugadorId: 1 } } } },
    });

    expect(JSON.stringify(proyectarEstadoRed(estadoVacio))).not.toBe(
      JSON.stringify(proyectarEstadoRed(estadoConCarta)),
    );
  });

  it('sin fase de armado (armado: null) no rompe', () => {
    const estado = crearEstadoDePrueba({ faseGlobal: 'tablero', armado: null });
    const red = proyectarEstadoRed(estado);
    expect(red.armado).toBeNull();
  });
});
