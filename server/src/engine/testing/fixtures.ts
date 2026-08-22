import type { Club, Jugador, Tecnico } from '@mut/shared';
import { LIGA_ID } from '@mut/shared';

let siguienteId = 1;

export function crearJugadorDePrueba(overrides: Partial<Jugador> = {}): Jugador {
  const id = overrides.id ?? siguienteId++;
  const posicion = overrides.posicion ?? 'ST';
  return {
    id,
    assetId: id,
    nombre: `Jugador${id}`,
    apellido: 'DePrueba',
    nombreCompleto: `Jugador${id} DePrueba`,
    rating: 70,
    posicion,
    // Por defecto coincide con `posicion` — evita que overrides parciales
    // (solo `posicion`, sin `posicionesPosibles`) dejen un jugador de
    // prueba cuya posición principal no está entre sus propias posibles.
    posicionesPosibles: [posicion],
    ligaId: LIGA_ID.MLS,
    liga: 'Liga De Prueba',
    nacionId: 1,
    nacion: 'Nación De Prueba',
    clubId: 1,
    club: 'Club De Prueba',
    rareflag: 1,
    calidad: 'Rare',
    skillMoves: 3,
    pieMalo: 3,
    pieBueno: 3,
    precioConsola: 0,
    precioPc: 0,
    year: 2026,
    imagenJugadorUrl: '',
    imagenCartaUrl: '',
    ...overrides,
  };
}

export function crearTecnicoDePrueba(overrides: Partial<Tecnico> = {}): Tecnico {
  const id = overrides.id ?? siguienteId++;
  return {
    id,
    nombre: `Tecnico${id}`,
    apellido: 'DePrueba',
    nombreCompleto: `Tecnico${id} DePrueba`,
    nombreComun: null,
    altura: 180,
    peso: 80,
    nacionId: 1,
    nacion: 'Nación De Prueba',
    clubId: 1,
    club: 'Club De Prueba',
    ligaId: LIGA_ID.MLS,
    liga: 'Liga De Prueba',
    imagenUrl: '',
    ...overrides,
  };
}

export function crearClubDePrueba(overrides: Partial<Club> = {}): Club {
  const id = overrides.id ?? siguienteId++;
  return {
    id,
    nombre: `Club${id}`,
    nombreOficial: `Club${id} De Prueba`,
    ligaId: LIGA_ID.MLS,
    liga: 'Liga De Prueba',
    nacionId: 1,
    imagenClaraUrl: '',
    imagenOscuraUrl: '',
    ...overrides,
  };
}

/**
 * Reinicia el contador interno de ids autogenerados — llamar en un
 * `beforeEach` si un test necesita ids predecibles desde 1.
 */
export function reiniciarContadorDePrueba(): void {
  siguienteId = 1;
}

const RATINGS_SPREAD = [50, 55, 60, 65, 70, 75, 80, 85, 90, 95];

/**
 * Pool chico pero con rating repartido (para tests de percentil/tier):
 * `cantidadPorPosicion` jugadores de cada una de las 9 posiciones de la
 * formación, todos en `ligaId`, con ratings distribuidos en todo el rango.
 */
export function crearPoolLigaDePrueba(
  ligaId: number,
  posiciones: readonly string[] = ['GK', 'RB', 'CB', 'LB', 'CM', 'CAM', 'RW', 'ST', 'LW'],
  cantidadPorPosicion = 10,
): Jugador[] {
  const jugadores: Jugador[] = [];
  for (const posicion of posiciones) {
    for (let i = 0; i < cantidadPorPosicion; i++) {
      const rating = RATINGS_SPREAD[i % RATINGS_SPREAD.length] ?? 70;
      jugadores.push(
        crearJugadorDePrueba({
          ligaId,
          posicion,
          posicionesPosibles: [posicion],
          rating,
        }),
      );
    }
  }
  return jugadores;
}

/** Jugador cuya única posición (principal + secundaria) es CDM/LM/RM — nunca debe salir sorteado. */
export function crearJugadorNoElegibleDePrueba(overrides: Partial<Jugador> = {}): Jugador {
  return crearJugadorDePrueba({
    posicion: 'CDM',
    posicionesPosibles: ['LM', 'RM'],
    ...overrides,
  });
}
