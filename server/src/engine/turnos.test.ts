import { beforeEach, describe, expect, it } from 'vitest';
import { avanzarTurno, resolverEfectoDeCelda, tirarDados } from './turnos.js';
import { crearRngSemilla } from './rng.js';
import { reiniciarContadorDePrueba } from './testing/fixtures.js';
import { crearEstadoDePrueba, crearJugadorEnPartidaDePrueba } from './testing/estado.js';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

describe('tirarDados — movimiento', () => {
  it('mueve al jugador según la suma de los dados', () => {
    const estado = crearEstadoDePrueba({ rondaActual: 2 });
    const posicionInicial = estado.jugadores[0]!.posicionTablero;
    const rng = crearRngSemilla(1);
    tirarDados(estado, 'j1', rng);
    const nuevaPosicion = estado.jugadores[0]!.posicionTablero;
    const pasos = (nuevaPosicion - posicionInicial + 40) % 40;
    expect(pasos).toBeGreaterThanOrEqual(2);
    expect(pasos).toBeLessThanOrEqual(12);
  });

  it('paga $100M al pasar o caer en GO', () => {
    const estado = crearEstadoDePrueba({
      rondaActual: 2,
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 38 })],
      ordenAsientos: ['j1'],
    });
    const rng = crearRngSemilla(1);
    // Con posicionTablero=38, cualquier tirada de 2 a 12 cruza o cae en el índice 0 (38+2=40%40=0 hasta 38+12=50%40=10).
    tirarDados(estado, 'j1', rng);
    expect(estado.jugadores[0]?.presupuesto).toBe(1100);
  });

  it('rechaza tirar fuera de turno', () => {
    const estado = crearEstadoDePrueba({ rondaActual: 2 });
    const error = tirarDados(estado, 'j2', crearRngSemilla(1));
    expect(error).not.toBeNull();
  });
});

describe('tirarDados — dobles', () => {
  it('un doble consecutivo (sin llegar a 3) otorga turno extra: el mismo jugador sigue siendo el actual', () => {
    let semilla = 1;
    let logrado = false;
    for (; semilla < 500; semilla++) {
      const prueba = crearEstadoDePrueba({ rondaActual: 2 });
      tirarDados(prueba, 'j1', crearRngSemilla(semilla));
      if (prueba.dobleConsecutivos === 1) {
        logrado = true;
        break;
      }
    }
    expect(logrado).toBe(true);

    const estado = crearEstadoDePrueba({ rondaActual: 2 });
    tirarDados(estado, 'j1', crearRngSemilla(semilla));
    expect(estado.dobleConsecutivos).toBe(1);
    expect(estado.pendienteAvanzarTurno).toBe(false);
    expect(estado.turnoActualIndex).toBe(0);
  });

  it('3 dobles seguidos mandan a Descendido y anulan el movimiento de esa tirada', () => {
    const estado = crearEstadoDePrueba({ rondaActual: 2 });
    // Forzamos el streak manualmente y usamos un rng que dé un doble en la siguiente tirada.
    estado.dobleConsecutivos = 2;
    const posicionAntes = estado.jugadores[0]!.posicionTablero;

    // Buscamos una semilla que dé doble en la primera tirada.
    let semilla = 1;
    let logrado = false;
    for (; semilla < 200; semilla++) {
      const prueba = crearEstadoDePrueba({ rondaActual: 2 });
      prueba.dobleConsecutivos = 2;
      const rngPrueba = crearRngSemilla(semilla);
      tirarDados(prueba, 'j1', rngPrueba);
      if (prueba.jugadores[0]?.enDescendido) {
        logrado = true;
        break;
      }
    }
    expect(logrado).toBe(true);

    const rng = crearRngSemilla(semilla);
    tirarDados(estado, 'j1', rng);
    expect(estado.jugadores[0]?.enDescendido).toBe(true);
    expect(estado.dobleConsecutivos).toBe(0);
    expect(estado.jugadores[0]?.posicionTablero).toBe(posicionAntes); // el movimiento queda anulado
    expect(estado.pendienteAvanzarTurno).toBe(true);
  });
});

describe('primera vuelta — gate por jugador, solo sobre la compra de sobres', () => {
  it('un jugador que no completó su primera vuelta no puede comprar sobres: cae en celda de liga y no hay decisión de compra', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', primeraVueltaCompletada: false })],
      ordenAsientos: ['j1'],
    });
    resolverEfectoDeCelda(estado, 'j1', 1, crearRngSemilla(1)); // índice 1 = celda de liga (MLS)
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });

  it('un jugador que ya completó su primera vuelta sí puede comprar sobres', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1', primeraVueltaCompletada: true })],
      ordenAsientos: ['j1'],
    });
    resolverEfectoDeCelda(estado, 'j1', 1, crearRngSemilla(1));
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoDecisionCompra', celdaIndex: 1 });
  });

  it('impuesto se cobra igual aunque el jugador no haya completado su primera vuelta', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          primeraVueltaCompletada: false,
          presupuesto: 1000,
        }),
      ],
      ordenAsientos: ['j1'],
    });
    resolverEfectoDeCelda(estado, 'j1', 4, crearRngSemilla(1)); // índice 4 = impuesto (Multa por Doping, 100)
    expect(estado.jugadores[0]?.presupuesto).toBe(900);
    expect(estado.palcoDelClub).toBe(100);
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });

  it('Prensa Deportiva se roba y aplica igual aunque el jugador no haya completado su primera vuelta', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          primeraVueltaCompletada: false,
          presupuesto: 1000,
        }),
      ],
      ordenAsientos: ['j1'],
      // robarCarta hace pop() del final del mazo: carta 2 = "Viral en redes", +50.
      mazoPrensa: { mazo: [2], descarte: [] },
    });
    resolverEfectoDeCelda(estado, 'j1', 7, crearRngSemilla(1)); // índice 7 = Prensa Deportiva
    expect(estado.jugadores[0]?.presupuesto).toBe(1050);
    expect(estado.eventos.some((e) => e.tipo === 'cartaPrensa')).toBe(true);
  });

  it('que un jugador complete su vuelta no desbanea a otro que todavía no completó la suya', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', primeraVueltaCompletada: true }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', primeraVueltaCompletada: false }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });

    resolverEfectoDeCelda(estado, 'j1', 1, crearRngSemilla(1));
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoDecisionCompra', celdaIndex: 1 });

    resolverEfectoDeCelda(estado, 'j2', 1, crearRngSemilla(1));
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });

  it('tirarDados marca primeraVueltaCompletada al pasar o caer en GO, y a partir de ahí ese jugador puede comprar', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({
          id: 'j1',
          posicionTablero: 38,
          primeraVueltaCompletada: false,
        }),
      ],
      ordenAsientos: ['j1'],
    });
    // Con posicionTablero=38, cualquier tirada de 2 a 12 cruza o cae en GO.
    tirarDados(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.primeraVueltaCompletada).toBe(true);
  });
});

describe('avanzarTurno', () => {
  it('saltea a los jugadores quebrados', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', quebrado: true }),
        crearJugadorEnPartidaDePrueba({ id: 'j3' }),
      ],
      ordenAsientos: ['j1', 'j2', 'j3'],
      turnoActualIndex: 0,
    });
    avanzarTurno(estado);
    expect(estado.ordenAsientos[estado.turnoActualIndex]).toBe('j3');
  });

  it('una vuelta completa a la mesa incrementa rondaActual', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
      ordenAsientos: ['j1', 'j2'],
      turnoActualIndex: 1,
      rondaActual: 3,
    });
    avanzarTurno(estado);
    expect(estado.turnoActualIndex).toBe(0);
    expect(estado.rondaActual).toBe(4);
  });

  it('dispara la fase de armado (sección 7) al superar totalRondas', () => {
    const estado = crearEstadoDePrueba({
      configuracion: { totalRondas: 2 },
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2' }),
      ],
      ordenAsientos: ['j1', 'j2'],
      turnoActualIndex: 1,
      rondaActual: 2,
    });
    avanzarTurno(estado, 1_000);
    expect(estado.faseGlobal).toBe('armado');
    expect(estado.armado).toEqual({
      deadline: 1_000 + 5 * 60_000,
      asignaciones: { j1: {}, j2: {} },
      listos: { j1: false, j2: false },
    });
  });

  it('dispara la fase de armado (sección 7) si queda ≤1 jugador activo', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', quebrado: true }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });
    avanzarTurno(estado, 1_000);
    expect(estado.faseGlobal).toBe('armado');
    // El jugador en quiebra participa igual (sección 3.3): sigue en ordenAsientos.
    expect(Object.keys(estado.armado!.asignaciones)).toEqual(['j1', 'j2']);
  });
});
