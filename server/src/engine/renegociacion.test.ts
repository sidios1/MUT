import { describe, expect, it } from 'vitest';
import { forzarRenegociacion } from './renegociacion.js';
import { crearJugadorDePrueba } from './testing/fixtures.js';
import { crearEstadoDePrueba, crearJugadorEnPartidaDePrueba } from './testing/estado.js';
import type { EstadoCelda } from '@mut/shared';

function celdasCon(indice: number, celda: EstadoCelda): EstadoCelda[] {
  return Array.from({ length: 40 }, (_, i) =>
    i === indice ? celda : { ventanaRenegociacion: null },
  );
}

describe('forzarRenegociacion', () => {
  it('paga 200% del último precio pagado y transfiere la carta', () => {
    const jugador = crearJugadorDePrueba();
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          posicionTablero: 5,
          miClub: [
            { tipo: 'jugador', jugador, origen: { tipo: 'restoDelMundo' }, posicionElegida: 'ST' },
          ],
        }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', posicionTablero: 5 }),
      ],
      ordenAsientos: ['j1', 'j2'],
      celdas: celdasCon(5, {
        ventanaRenegociacion: {
          compradorId: 'j1',
          precioUltimoPagado: 100,
          entrada: { tipo: 'jugador', jugadorId: jugador.id },
        },
      }),
    });

    const error = forzarRenegociacion(estado, 'j2', 5);
    expect(error).toBeNull();

    const j1 = estado.jugadores.find((j) => j.id === 'j1')!;
    const j2 = estado.jugadores.find((j) => j.id === 'j2')!;
    expect(j2.presupuesto).toBe(800); // 1000 - 200 (200% de 100)
    expect(j1.miClub).toHaveLength(0);
    expect(j2.miClub).toEqual([
      { tipo: 'jugador', jugador, origen: { tipo: 'restoDelMundo' }, posicionElegida: 'ST' },
    ]);
    expect(estado.celdas[5]?.ventanaRenegociacion).toEqual({
      compradorId: 'j2',
      precioUltimoPagado: 200,
      entrada: { tipo: 'jugador', jugadorId: jugador.id },
    });
  });

  it('una segunda renegociación compone sobre el precio de la renegociación anterior, no el original', () => {
    const jugador = crearJugadorDePrueba();
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 5 }),
        crearJugadorEnPartidaDePrueba({
          id: 'j2',
          posicionTablero: 5,
          miClub: [
            { tipo: 'jugador', jugador, origen: { tipo: 'restoDelMundo' }, posicionElegida: 'ST' },
          ],
        }),
        crearJugadorEnPartidaDePrueba({ id: 'j3', posicionTablero: 5 }),
      ],
      ordenAsientos: ['j1', 'j2', 'j3'],
      celdas: celdasCon(5, {
        ventanaRenegociacion: {
          compradorId: 'j2',
          precioUltimoPagado: 200,
          entrada: { tipo: 'jugador', jugadorId: jugador.id },
        },
      }),
    });

    forzarRenegociacion(estado, 'j3', 5); // 200 -> 400
    expect(estado.celdas[5]?.ventanaRenegociacion?.precioUltimoPagado).toBe(400);

    // Ahora j1 fuerza de nuevo: debe componer sobre 400 (=800), no sobre el original 100.
    const j1 = estado.jugadores.find((j) => j.id === 'j1')!;
    j1.presupuesto = 2000;
    forzarRenegociacion(estado, 'j1', 5);
    expect(estado.celdas[5]?.ventanaRenegociacion?.precioUltimoPagado).toBe(800);
    expect(estado.celdas[5]?.ventanaRenegociacion?.compradorId).toBe('j1');
  });

  it('el comprador original no puede forzar renegociación sobre su propia celda', () => {
    const jugador = crearJugadorDePrueba();
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 5 })],
      ordenAsientos: ['j1'],
      celdas: celdasCon(5, {
        ventanaRenegociacion: {
          compradorId: 'j1',
          precioUltimoPagado: 100,
          entrada: { tipo: 'jugador', jugadorId: jugador.id },
        },
      }),
    });
    expect(forzarRenegociacion(estado, 'j1', 5)).not.toBeNull();
  });

  it('rechaza si no hay ventana abierta en esa celda', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 5 })],
      ordenAsientos: ['j1'],
    });
    expect(forzarRenegociacion(estado, 'j1', 5)).not.toBeNull();
  });

  it('deja quebrar al forzador si el pago lo deja en presupuesto <= 0, sin transferir la carta', () => {
    const jugador = crearJugadorDePrueba();
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          posicionTablero: 5,
          miClub: [
            { tipo: 'jugador', jugador, origen: { tipo: 'restoDelMundo' }, posicionElegida: 'ST' },
          ],
        }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', posicionTablero: 5, presupuesto: 150 }),
      ],
      ordenAsientos: ['j1', 'j2'],
      celdas: celdasCon(5, {
        ventanaRenegociacion: {
          compradorId: 'j1',
          precioUltimoPagado: 100,
          entrada: { tipo: 'jugador', jugadorId: jugador.id },
        },
      }),
    });

    const error = forzarRenegociacion(estado, 'j2', 5);
    expect(error).toBeNull();

    const j1 = estado.jugadores.find((j) => j.id === 'j1')!;
    const j2 = estado.jugadores.find((j) => j.id === 'j2')!;
    expect(j2.quebrado).toBe(true);
    expect(j2.presupuesto).toBe(-50);
    expect(j2.miClub).toHaveLength(0);
    expect(j1.miClub).toHaveLength(1); // la carta se queda con el vendedor original
  });

  it('solo quien está parado en la celda puede forzar la renegociación', () => {
    const jugador = crearJugadorDePrueba();
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 5 }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', posicionTablero: 9 }), // parado en otra celda
      ],
      ordenAsientos: ['j1', 'j2'],
      celdas: celdasCon(5, {
        ventanaRenegociacion: {
          compradorId: 'j1',
          precioUltimoPagado: 100,
          entrada: { tipo: 'jugador', jugadorId: jugador.id },
        },
      }),
    });
    expect(forzarRenegociacion(estado, 'j2', 5)).not.toBeNull();
  });
});
