import { beforeEach, describe, expect, it } from 'vitest';
import { crearEstadoInicial } from './preparacion.js';
import { crearRngSemilla } from './rng.js';
import { elegirClub } from './seleccionClub.js';
import { crearClubDePrueba, reiniciarContadorDePrueba } from './testing/fixtures.js';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

function crearEstadoDePruebaSeleccionClub(cantidadClubes = 3) {
  const clubes = Array.from({ length: cantidadClubes }, () => crearClubDePrueba());
  const estado = crearEstadoInicial(
    [],
    [],
    clubes,
    ['Ana', 'Beto', 'Carlos'],
    { totalRondas: 5 },
    crearRngSemilla(1),
  );
  return { estado, clubes };
}

describe('elegirClub', () => {
  it('rechaza fuera de turno', () => {
    const { estado, clubes } = crearEstadoDePruebaSeleccionClub();
    const error = elegirClub(estado, 'j2', clubes[0]!.id);
    expect(error).not.toBeNull();
    expect(estado.jugadores.find((j) => j.id === 'j2')?.clubTokenId).toBeNull();
  });

  it('rechaza un clubId inexistente', () => {
    const { estado } = crearEstadoDePruebaSeleccionClub();
    const error = elegirClub(estado, 'j1', 999999);
    expect(error).not.toBeNull();
  });

  it('asigna el club al jugador de turno y avanza turnoActualIndex', () => {
    const { estado, clubes } = crearEstadoDePruebaSeleccionClub();
    const error = elegirClub(estado, 'j1', clubes[0]!.id);
    expect(error).toBeNull();
    expect(estado.jugadores.find((j) => j.id === 'j1')?.clubTokenId).toBe(clubes[0]!.id);
    expect(estado.turnoActualIndex).toBe(1);
    expect(estado.faseGlobal).toBe('seleccionClub');
  });

  it('rechaza un club ya elegido por otro jugador (conflicto resuelto por orden de turno)', () => {
    const { estado, clubes } = crearEstadoDePruebaSeleccionClub();
    elegirClub(estado, 'j1', clubes[0]!.id);
    const error = elegirClub(estado, 'j2', clubes[0]!.id);
    expect(error).not.toBeNull();
    expect(estado.jugadores.find((j) => j.id === 'j2')?.clubTokenId).toBeNull();
    // El turno sigue en j2 — el rechazo no lo hace avanzar.
    expect(estado.ordenAsientos[estado.turnoActualIndex]).toBe('j2');
  });

  it('transiciona a "preparacion" automáticamente cuando el último jugador elige', () => {
    const { estado, clubes } = crearEstadoDePruebaSeleccionClub();
    elegirClub(estado, 'j1', clubes[0]!.id);
    elegirClub(estado, 'j2', clubes[1]!.id);
    expect(estado.faseGlobal).toBe('seleccionClub');
    const error = elegirClub(estado, 'j3', clubes[2]!.id);
    expect(error).toBeNull();
    expect(estado.faseGlobal).toBe('preparacion');
    expect(estado.preparacion?.sobresAbiertosPorJugador).toEqual({ j1: 0, j2: 0, j3: 0 });
    expect(estado.turnoActualIndex).toBe(0);
  });

  it('rechaza elegirClub fuera de la fase de selección de club', () => {
    const { estado, clubes } = crearEstadoDePruebaSeleccionClub();
    elegirClub(estado, 'j1', clubes[0]!.id);
    elegirClub(estado, 'j2', clubes[1]!.id);
    elegirClub(estado, 'j3', clubes[2]!.id);
    expect(estado.faseGlobal).toBe('preparacion');
    const error = elegirClub(estado, 'j1', clubes[0]!.id);
    expect(error).not.toBeNull();
  });
});
