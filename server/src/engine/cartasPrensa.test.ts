import { LIGA_ID } from '@mut/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  activarDobleFichaje,
  crearMazoInicial,
  declinarEleccionCarta,
  elegirCambioDeAgente,
  elegirRoboJugador,
  robarYAplicarCarta,
} from './cartasPrensa.js';
import { crearRngSemilla } from './rng.js';
import { crearJugadorDePrueba, reiniciarContadorDePrueba } from './testing/fixtures.js';
import { crearEstadoDePrueba, crearJugadorEnPartidaDePrueba } from './testing/estado.js';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

function estadoConCarta(carta: number, overrides: Parameters<typeof crearEstadoDePrueba>[0] = {}) {
  return crearEstadoDePrueba({
    mazoPrensa: { mazo: [carta], descarte: [] },
    ...overrides,
  });
}

describe('mazo de Prensa Deportiva', () => {
  it('crearMazoInicial contiene exactamente las 16 cartas, una vez cada una', () => {
    const mazo = crearMazoInicial(crearRngSemilla(1));
    expect(mazo.mazo.sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(mazo.descarte).toEqual([]);
  });

  it('roba sin reposición hasta agotarse y remezcla el descarte al vaciarse', () => {
    const estado = crearEstadoDePrueba({ mazoPrensa: crearMazoInicial(crearRngSemilla(5)) });
    const rng = crearRngSemilla(5);
    const vistas: number[] = [];
    for (let i = 0; i < 16; i++) {
      const antes = estado.mazoPrensa.mazo.length;
      robarYAplicarCarta(estado, 'j1', rng);
      expect(estado.mazoPrensa.mazo.length).toBe(antes - 1);
      vistas.push(estado.mazoPrensa.descarte.at(-1)!);
    }
    expect(vistas.sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(estado.mazoPrensa.mazo).toHaveLength(0);

    // La 17ma tirada remezcla el descarte de vuelta al mazo.
    robarYAplicarCarta(estado, 'j1', rng);
    expect(estado.mazoPrensa.mazo).toHaveLength(15);
    expect(estado.mazoPrensa.descarte).toHaveLength(1);
  });
});

describe('carta 1 — Fichaje bomba', () => {
  it('activa el descuento en la próxima compra', () => {
    const estado = estadoConCarta(1);
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.descuentoProximaCompra).toBe(true);
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });
});

describe('carta 2 — Viral en redes', () => {
  it('otorga $50M', () => {
    const estado = estadoConCarta(2);
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.presupuesto).toBe(1050);
  });
});

describe('carta 3 — Escándalo de vestuario', () => {
  it('marca que pierde el próximo turno', () => {
    const estado = estadoConCarta(3);
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.saltarProximoTurno).toBe(true);
  });
});

describe('carta 4 — Lesión de último minuto', () => {
  it('quita un jugador aleatorio de Mi Club', () => {
    const jugador = crearJugadorDePrueba();
    const estado = estadoConCarta(4, {
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          miClub: [
            { tipo: 'jugador', jugador, origen: { tipo: 'restoDelMundo' }, posicionElegida: 'ST' },
          ],
        }),
      ],
      ordenAsientos: ['j1'],
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.miClub).toHaveLength(0);
  });

  it('no-op si Mi Club está vacío', () => {
    const estado = estadoConCarta(4);
    expect(() => robarYAplicarCarta(estado, 'j1', crearRngSemilla(1))).not.toThrow();
    expect(estado.jugadores[0]?.miClub).toHaveLength(0);
  });
});

describe('carta 5 — Descendiste', () => {
  it('manda directo a Descendido', () => {
    const estado = estadoConCarta(5);
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.enDescendido).toBe(true);
    expect(estado.jugadores[0]?.intentosDescendidoUsados).toBe(0);
  });
});

describe('carta 6 — Entrevista exclusiva', () => {
  it('otorga $25M', () => {
    const estado = estadoConCarta(6);
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.presupuesto).toBe(1025);
  });
});

describe('carta 7 — Crisis de resultados', () => {
  it('cobra $40M y puede disparar quiebra', () => {
    const estado = estadoConCarta(7, {
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 30 })],
      ordenAsientos: ['j1'],
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.presupuesto).toBe(-10);
    expect(estado.jugadores[0]?.quebrado).toBe(true);
  });
});

describe('carta 8 — Fichaje sorpresa', () => {
  it('no-op si ningún rival tiene jugadores', () => {
    const estado = estadoConCarta(8, {
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });

  it('permite robar un jugador de Mi Club de un rival', () => {
    const jugador = crearJugadorDePrueba();
    const estado = estadoConCarta(8, {
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({
          id: 'j2',
          miClub: [
            { tipo: 'jugador', jugador, origen: { tipo: 'restoDelMundo' }, posicionElegida: 'ST' },
          ],
        }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoEleccionCarta', carta: 8 });

    const error = elegirRoboJugador(estado, 'j1', 'j2', jugador.id);
    expect(error).toBeNull();
    expect(estado.jugadores[0]?.miClub).toHaveLength(1);
    expect(estado.jugadores[1]?.miClub).toHaveLength(0);
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });
});

describe('carta 9 — Renovación de contrato', () => {
  it('otorga $35M', () => {
    const estado = estadoConCarta(9);
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.presupuesto).toBe(1035);
  });
});

describe('carta 10 — Rumor de salida', () => {
  it('cobra $30M y puede disparar quiebra', () => {
    const estado = estadoConCarta(10, {
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 20 })],
      ordenAsientos: ['j1'],
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.quebrado).toBe(true);
  });
});

describe('carta 11 — Portada de revista', () => {
  it('mueve a Nueva Temporada Y cobra el paso', () => {
    const estado = estadoConCarta(11, {
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 20 })],
      ordenAsientos: ['j1'],
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.posicionTablero).toBe(0);
    expect(estado.jugadores[0]?.presupuesto).toBe(1100);
  });
});

describe('carta 12 — Suspensión mediática', () => {
  it('retrocede 3 casillas y resuelve el efecto de la nueva celda', () => {
    const estado = estadoConCarta(12, {
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 4 })], // impuesto Doping
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.posicionTablero).toBe(1); // 4 - 3
  });
});

describe('carta 13 — Doble fichaje', () => {
  it('no-op fuera de una celda de liga', () => {
    const estado = estadoConCarta(13, {
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 0 })], // GO
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });

  it('en una celda de liga abre la elección de 2 sobres gratis de esa liga', () => {
    const stJugador = crearJugadorDePrueba({ ligaId: LIGA_ID.MLS, posicion: 'ST' });
    const camJugador = crearJugadorDePrueba({ ligaId: LIGA_ID.MLS, posicion: 'CAM' });
    const estado = estadoConCarta(13, {
      catalogo: { jugadores: [stJugador, camJugador], tecnicos: [] },
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 1 })], // MLS
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoEleccionCarta', carta: 13 });

    expect(activarDobleFichaje(estado, 'j1')).toBeNull();
    expect(estado.faseTurno).toEqual({
      tipo: 'esperandoEleccionPosicion',
      celdaIndex: 1,
      ligaId: LIGA_ID.MLS,
      sobresPendientes: 2,
      abreVentana: false,
    });
  });
});

describe('carta 14 — Fake news', () => {
  it('cobra $20M y puede disparar quiebra', () => {
    const estado = estadoConCarta(14, {
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', presupuesto: 10 })],
      ordenAsientos: ['j1'],
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.quebrado).toBe(true);
  });
});

describe('carta 15 — Racha ganadora', () => {
  it('otorga $60M', () => {
    const estado = estadoConCarta(15);
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.presupuesto).toBe(1060);
  });
});

describe('carta 16 — Cambio de agente', () => {
  it('no-op si Mi Club está vacío', () => {
    const estado = estadoConCarta(16);
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });

  it('cambia el jugador elegido por un sobre nuevo de la misma liga y posición, sin devolver el viejo al pool', () => {
    const viejo = crearJugadorDePrueba({ ligaId: LIGA_ID.MLS, posicion: 'ST' });
    const nuevo = crearJugadorDePrueba({ ligaId: LIGA_ID.MLS, posicion: 'ST' });
    const estado = estadoConCarta(16, {
      catalogo: { jugadores: [nuevo], tecnicos: [] },
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          miClub: [
            {
              tipo: 'jugador',
              jugador: viejo,
              origen: { tipo: 'liga', ligaId: LIGA_ID.MLS },
              posicionElegida: 'ST',
            },
          ],
        }),
      ],
      ordenAsientos: ['j1'],
      pools: { jugadoresExtraidos: new Set([viejo.id]), tecnicosExtraidos: new Set() },
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoEleccionCarta', carta: 16 });

    const error = elegirCambioDeAgente(estado, 'j1', viejo.id, crearRngSemilla(1));
    expect(error).toBeNull();
    expect(estado.jugadores[0]?.miClub).toHaveLength(1);
    expect(estado.jugadores[0]?.miClub[0]).toEqual({
      tipo: 'jugador',
      jugador: nuevo,
      origen: { tipo: 'liga', ligaId: LIGA_ID.MLS },
      posicionElegida: 'ST',
    });
    expect(estado.pools.jugadoresExtraidos.has(viejo.id)).toBe(true); // el viejo nunca vuelve al pool
    expect(estado.pools.jugadoresExtraidos.has(nuevo.id)).toBe(true);
  });
});

describe('declinarEleccionCarta', () => {
  it('cierra cualquier elección de carta pendiente sin efecto', () => {
    const estado = estadoConCarta(16, {
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          miClub: [
            {
              tipo: 'jugador',
              jugador: crearJugadorDePrueba(),
              origen: { tipo: 'restoDelMundo' },
              posicionElegida: 'ST',
            },
          ],
        }),
      ],
      ordenAsientos: ['j1'],
    });
    robarYAplicarCarta(estado, 'j1', crearRngSemilla(1));
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoEleccionCarta', carta: 16 });
    expect(declinarEleccionCarta(estado, 'j1')).toBeNull();
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
    expect(estado.jugadores[0]?.miClub).toHaveLength(1); // no cambió nada
  });
});
