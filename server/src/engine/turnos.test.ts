import { beforeEach, describe, expect, it } from 'vitest';
import { avanzarTurno, tirarDados } from './turnos.js';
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

describe('ronda 1 — sin efectos de celda', () => {
  it('caer en cualquier celda no tiene efecto, incluido el pago de GO', () => {
    const estado = crearEstadoDePrueba({
      rondaActual: 1,
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1', posicionTablero: 38, presupuesto: 1000 }),
      ],
      ordenAsientos: ['j1'],
    });
    tirarDados(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.presupuesto).toBe(1000); // sin pago de GO ni de nada más
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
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

  it('marca fin de partida al superar totalRondas', () => {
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
    avanzarTurno(estado);
    expect(estado.faseGlobal).toBe('finalizado');
  });

  it('marca fin de partida si queda ≤1 jugador activo', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [
        crearJugadorEnPartidaDePrueba({ id: 'j1' }),
        crearJugadorEnPartidaDePrueba({ id: 'j2', quebrado: true }),
      ],
      ordenAsientos: ['j1', 'j2'],
    });
    avanzarTurno(estado);
    expect(estado.faseGlobal).toBe('finalizado');
  });
});
