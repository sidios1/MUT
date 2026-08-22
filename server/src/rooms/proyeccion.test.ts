import { describe, expect, it } from 'vitest';
import type { EventoLog } from '@mut/shared';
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
});
