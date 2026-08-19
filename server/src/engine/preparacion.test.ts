import { LIGA_ID, LIGAS_PRINCIPALES } from '@mut/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  abrirSobreInicial,
  crearEstadoInicial,
  SOBRES_INICIALES_POR_JUGADOR,
} from './preparacion.js';
import { crearRngSemilla } from './rng.js';
import { crearPoolLigaDePrueba, reiniciarContadorDePrueba } from './testing/fixtures.js';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

describe('crearEstadoInicial', () => {
  it('arranca con presupuesto de $1000M para todos', () => {
    const estado = crearEstadoInicial(
      [],
      [],
      ['Ana', 'Beto'],
      { totalRondas: 10 },
      crearRngSemilla(1),
    );
    expect(estado.jugadores.every((j) => j.presupuesto === 1000)).toBe(true);
  });

  it('arranca en fase de preparación con 0 sobres abiertos por jugador', () => {
    const estado = crearEstadoInicial(
      [],
      [],
      ['Ana', 'Beto'],
      { totalRondas: 10 },
      crearRngSemilla(1),
    );
    expect(estado.faseGlobal).toBe('preparacion');
    expect(estado.preparacion?.sobresAbiertosPorJugador).toEqual({ j1: 0, j2: 0 });
  });
});

describe('abrirSobreInicial', () => {
  it('no descuenta presupuesto', () => {
    const pool = crearPoolLigaDePrueba(LIGA_ID.MLS, ['ST'], 5);
    const estado = crearEstadoInicial(
      pool,
      [],
      ['Ana', 'Beto'],
      { totalRondas: 10 },
      crearRngSemilla(1),
    );
    abrirSobreInicial(estado, 'j1', LIGA_ID.MLS, 'ST', crearRngSemilla(1));
    expect(estado.jugadores[0]?.presupuesto).toBe(1000);
  });

  it('agrega la entrada correcta a Mi Club', () => {
    const pool = crearPoolLigaDePrueba(LIGA_ID.MLS, ['ST'], 5);
    const estado = crearEstadoInicial(
      pool,
      [],
      ['Ana', 'Beto'],
      { totalRondas: 10 },
      crearRngSemilla(1),
    );
    abrirSobreInicial(estado, 'j1', LIGA_ID.MLS, 'ST', crearRngSemilla(1));
    expect(estado.jugadores[0]?.miClub).toHaveLength(1);
    expect(estado.jugadores[0]?.miClub[0]?.tipo).toBe('jugador');
  });

  it('rechaza una liga fuera de las 8 principales', () => {
    const estado = crearEstadoInicial([], [], ['Ana'], { totalRondas: 10 }, crearRngSemilla(1));
    const error = abrirSobreInicial(estado, 'j1', LIGA_ID.ICONS, 'ST', crearRngSemilla(1));
    expect(error).not.toBeNull();
    expect(estado.jugadores[0]?.miClub).toHaveLength(0);
  });

  it('tras 6 sobres por todos los jugadores pasa a fase de tablero', () => {
    const jugadoresDisponibles = crearPoolLigaDePrueba(LIGA_ID.MLS, ['ST'], 20);
    const estado = crearEstadoInicial(
      jugadoresDisponibles,
      [],
      ['Ana', 'Beto'],
      { totalRondas: 10 },
      crearRngSemilla(1),
    );
    const rng = crearRngSemilla(1);
    for (const id of ['j1', 'j2']) {
      for (let i = 0; i < SOBRES_INICIALES_POR_JUGADOR; i++) {
        abrirSobreInicial(estado, id, LIGA_ID.MLS, 'ST', rng);
      }
    }
    expect(estado.faseGlobal).toBe('tablero');
    expect(estado.preparacion).toBeNull();
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });

  it('rechaza un 7mo sobre inicial para un jugador que ya completó los suyos', () => {
    const jugadoresDisponibles = crearPoolLigaDePrueba(LIGA_ID.MLS, ['ST'], 20);
    const estado = crearEstadoInicial(
      jugadoresDisponibles,
      [],
      ['Ana', 'Beto'],
      { totalRondas: 10 },
      crearRngSemilla(1),
    );
    const rng = crearRngSemilla(1);
    for (let i = 0; i < SOBRES_INICIALES_POR_JUGADOR; i++) {
      abrirSobreInicial(estado, 'j1', LIGA_ID.MLS, 'ST', rng);
    }
    const error = abrirSobreInicial(estado, 'j1', LIGA_ID.MLS, 'ST', rng);
    expect(error).not.toBeNull();
  });
});

describe('LIGAS_PRINCIPALES', () => {
  it('tiene las 8 ligas principales, sin Icons', () => {
    expect(LIGAS_PRINCIPALES).toHaveLength(8);
    expect(LIGAS_PRINCIPALES).not.toContain(LIGA_ID.ICONS);
  });
});
