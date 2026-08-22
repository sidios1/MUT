import { describe, expect, it } from 'vitest';
import type { EntradaMiClub, EventoLog, JugadorEnPartida, Tecnico } from '@mut/shared';
import {
  eventosNuevos,
  pasosPendientesPorJugador,
  revelacionesNuevasPorJugador,
} from './diffEstado.js';

function jugador(overrides: Partial<JugadorEnPartida> = {}): JugadorEnPartida {
  return {
    id: 'j1',
    nombre: 'Ana',
    presupuesto: 1000,
    posicionTablero: 0,
    miClub: [],
    clubTokenId: null,
    quebrado: false,
    enDescendido: false,
    intentosDescendidoUsados: 0,
    saltarProximoTurno: false,
    descuentoProximaCompra: false,
    primeraVueltaCompletada: false,
    ...overrides,
  };
}

describe('eventosNuevos', () => {
  it('sin solape (ventana completa reemplazada), devuelve todo lo nuevo', () => {
    const anteriores: EventoLog[] = [{ tipo: 'tirada', jugadorId: 'j1', dado1: 1, dado2: 2 }];
    const nuevos: EventoLog[] = [
      { tipo: 'pago', jugadorId: 'j1', monto: 10, concepto: 'palco' },
      { tipo: 'pago', jugadorId: 'j1', monto: -20, concepto: 'impuesto' },
      { tipo: 'quiebra', jugadorId: 'j1' },
    ];
    expect(eventosNuevos(anteriores, nuevos)).toEqual(nuevos);
  });

  it('con solape parcial, devuelve solo la cola nueva', () => {
    const a: EventoLog = { tipo: 'tirada', jugadorId: 'j1', dado1: 1, dado2: 2 };
    const b: EventoLog = { tipo: 'compra', jugadorId: 'j1', celdaIndex: 1, precio: 10 };
    const c: EventoLog = { tipo: 'cartaPrensa', jugadorId: 'j1', carta: 5 };
    expect(eventosNuevos([a, b], [a, b, c])).toEqual([c]);
  });

  it('sin cambios, no hay eventos nuevos', () => {
    const eventos: EventoLog[] = [{ tipo: 'tirada', jugadorId: 'j1', dado1: 1, dado2: 2 }];
    expect(eventosNuevos(eventos, eventos)).toEqual([]);
  });
});

describe('pasosPendientesPorJugador', () => {
  it('sin snapshot anterior (primer render), no anima nada', () => {
    expect(pasosPendientesPorJugador(null, [jugador({ posicionTablero: 5 })])).toEqual({});
  });

  it('calcula los pasos hacia adelante, incluso al dar la vuelta', () => {
    const anteriores = [jugador({ id: 'j1', posicionTablero: 38 })];
    const nuevos = [jugador({ id: 'j1', posicionTablero: 3 })];
    expect(pasosPendientesPorJugador(anteriores, nuevos)).toEqual({ j1: 5 });
  });

  it('jugadores sin cambio de posición no aparecen en el resultado', () => {
    const anteriores = [jugador({ id: 'j1', posicionTablero: 5 })];
    const nuevos = [jugador({ id: 'j1', posicionTablero: 5 })];
    expect(pasosPendientesPorJugador(anteriores, nuevos)).toEqual({});
  });
});

function entradaTecnico(id: number): EntradaMiClub {
  return { tipo: 'tecnico', tecnico: { id, nombreCompleto: `Técnico ${id}` } as Tecnico };
}

describe('revelacionesNuevasPorJugador', () => {
  it('sin snapshot anterior (primer render), no reporta nada', () => {
    expect(revelacionesNuevasPorJugador(null, [jugador({ miClub: [entradaTecnico(1)] })])).toEqual(
      {},
    );
  });

  it('sin cambios en miClub, no hay revelaciones nuevas', () => {
    const club = [entradaTecnico(1)];
    const anteriores = [jugador({ id: 'j1', miClub: club })];
    const nuevos = [jugador({ id: 'j1', miClub: club })];
    expect(revelacionesNuevasPorJugador(anteriores, nuevos)).toEqual({});
  });

  it('una carta nueva agregada al final -> se reporta esa sola entrada', () => {
    const anteriores = [jugador({ id: 'j1', miClub: [entradaTecnico(1)] })];
    const nuevos = [jugador({ id: 'j1', miClub: [entradaTecnico(1), entradaTecnico(2)] })];
    expect(revelacionesNuevasPorJugador(anteriores, nuevos)).toEqual({
      j1: [entradaTecnico(2)],
    });
  });

  it('ráfaga de 2+ cartas nuevas coalescidas en un solo tick -> se reportan todas, en orden', () => {
    const anteriores = [jugador({ id: 'j1', miClub: [] })];
    const nuevos = [jugador({ id: 'j1', miClub: [entradaTecnico(1), entradaTecnico(2)] })];
    expect(revelacionesNuevasPorJugador(anteriores, nuevos)).toEqual({
      j1: [entradaTecnico(1), entradaTecnico(2)],
    });
  });

  it('jugadores sin cambio de miClub no aparecen en el resultado', () => {
    const club = [entradaTecnico(1)];
    const anteriores = [jugador({ id: 'j1', miClub: club }), jugador({ id: 'j2', miClub: [] })];
    const nuevos = [
      jugador({ id: 'j1', miClub: club }),
      jugador({ id: 'j2', miClub: [entradaTecnico(9)] }),
    ];
    expect(revelacionesNuevasPorJugador(anteriores, nuevos)).toEqual({ j2: [entradaTecnico(9)] });
  });
});
