import { LIGA_ID, LIGAS_PRINCIPALES, type GameState, type Jugador } from '@mut/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  abrirSobreInicial,
  crearEstadoInicial,
  iniciarFasePreparacion,
  SOBRES_INICIALES_POR_JUGADOR,
} from './preparacion.js';
import { crearRngSemilla } from './rng.js';
import { crearPoolLigaDePrueba, reiniciarContadorDePrueba } from './testing/fixtures.js';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

/**
 * `abrirSobreInicial` sortea liga Y posición internamente (100% aleatorio,
 * sección 1) — un pool restringido a una sola liga/posición dejaría la
 * mayoría de las tiradas sin jugador. Este pool cubre las 8 ligas
 * principales x 9 posiciones para que cualquier combinación sorteada tenga
 * candidatos.
 */
function crearPoolCompletoDePrueba(cantidadPorPosicion = 10): Jugador[] {
  return LIGAS_PRINCIPALES.flatMap((ligaId) =>
    crearPoolLigaDePrueba(ligaId, undefined, cantidadPorPosicion),
  );
}

/**
 * Salta directo a `faseGlobal: 'preparacion'` sin pasar por la selección de
 * club (que tiene su propio archivo de tests, `seleccionClub.test.ts`) — el
 * mismo criterio que `crearEstadoDePrueba` en `testing/estado.ts` para no
 * acoplar tests de un módulo a la orquestación completa de los anteriores.
 */
function crearEstadoEnPreparacion(pool: Jugador[]): GameState {
  const estado = crearEstadoInicial(
    pool,
    [],
    [],
    ['Ana', 'Beto'],
    { totalRondas: 10 },
    crearRngSemilla(1),
  );
  iniciarFasePreparacion(estado);
  return estado;
}

describe('crearEstadoInicial', () => {
  it('arranca con presupuesto de $1000M para todos', () => {
    const estado = crearEstadoInicial(
      [],
      [],
      [],
      ['Ana', 'Beto'],
      { totalRondas: 10 },
      crearRngSemilla(1),
    );
    expect(estado.jugadores.every((j) => j.presupuesto === 1000)).toBe(true);
  });

  it('arranca en fase de selección de club, sin fase de preparación todavía', () => {
    const estado = crearEstadoInicial(
      [],
      [],
      [],
      ['Ana', 'Beto'],
      { totalRondas: 10 },
      crearRngSemilla(1),
    );
    expect(estado.faseGlobal).toBe('seleccionClub');
    expect(estado.preparacion).toBeNull();
  });
});

describe('iniciarFasePreparacion', () => {
  it('pasa a fase de preparación con 0 sobres abiertos por jugador', () => {
    const estado = crearEstadoInicial(
      [],
      [],
      [],
      ['Ana', 'Beto'],
      { totalRondas: 10 },
      crearRngSemilla(1),
    );
    iniciarFasePreparacion(estado);
    expect(estado.faseGlobal).toBe('preparacion');
    expect(estado.preparacion?.sobresAbiertosPorJugador).toEqual({ j1: 0, j2: 0 });
  });
});

describe('abrirSobreInicial', () => {
  it('no descuenta presupuesto', () => {
    const estado = crearEstadoEnPreparacion(crearPoolCompletoDePrueba());
    abrirSobreInicial(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.presupuesto).toBe(1000);
  });

  it('agrega la entrada correcta a Mi Club', () => {
    const estado = crearEstadoEnPreparacion(crearPoolCompletoDePrueba());
    abrirSobreInicial(estado, 'j1', crearRngSemilla(1));
    expect(estado.jugadores[0]?.miClub).toHaveLength(1);
    expect(estado.jugadores[0]?.miClub[0]?.tipo).toBe('jugador');
  });

  it('no gatea por turno: cualquier jugador puede abrir sin esperar a los demás', () => {
    const estado = crearEstadoEnPreparacion(crearPoolCompletoDePrueba());
    const error = abrirSobreInicial(estado, 'j2', crearRngSemilla(1));
    expect(error).toBeNull();
    expect(estado.jugadores[1]?.miClub).toHaveLength(1);
  });

  it('tras 6 sobres por todos los jugadores (abiertos en paralelo, intercalados) pasa a fase de tablero', () => {
    const estado = crearEstadoEnPreparacion(crearPoolCompletoDePrueba());
    const rng = crearRngSemilla(1);
    for (let i = 0; i < SOBRES_INICIALES_POR_JUGADOR; i++) {
      abrirSobreInicial(estado, 'j2', rng);
      abrirSobreInicial(estado, 'j1', rng);
    }
    expect(estado.faseGlobal).toBe('tablero');
    expect(estado.preparacion).toBeNull();
    expect(estado.faseTurno).toEqual({ tipo: 'esperandoTirada' });
  });

  it('rechaza un 7mo sobre inicial para un jugador que ya completó los suyos', () => {
    const estado = crearEstadoEnPreparacion(crearPoolCompletoDePrueba());
    const rng = crearRngSemilla(1);
    for (let i = 0; i < SOBRES_INICIALES_POR_JUGADOR; i++) {
      abrirSobreInicial(estado, 'j1', rng);
    }
    const error = abrirSobreInicial(estado, 'j1', rng);
    expect(error).not.toBeNull();
  });
});

describe('LIGAS_PRINCIPALES', () => {
  it('tiene las 8 ligas principales, sin Icons', () => {
    expect(LIGAS_PRINCIPALES).toHaveLength(8);
    expect(LIGAS_PRINCIPALES).not.toContain(LIGA_ID.ICONS);
  });
});
