import { describe, expect, it } from 'vitest';
import type { EntradaMiClub, Jugador, Tecnico } from '@mut/shared';
import { fotoJugadorUrl, fotoTecnicoUrl, marcoCartaUrl } from './rutasImagenes.js';

function jugador(overrides: Partial<Jugador> = {}): Jugador {
  return {
    id: 1041,
    assetId: 1,
    nombre: 'Nombre',
    apellido: 'Apellido',
    nombreCompleto: 'Nombre Apellido',
    rating: 80,
    posicion: 'ST',
    posicionesPosibles: ['ST'],
    ligaId: 13,
    liga: 'Premier League',
    nacionId: 1,
    nacion: 'Nación',
    clubId: 1,
    club: 'Club',
    rareflag: 1,
    calidad: 'Rare',
    skillMoves: 3,
    pieMalo: 3,
    pieBueno: 4,
    precioConsola: 0,
    precioPc: 0,
    year: 2024,
    imagenJugadorUrl: 'https://remoto/no-usar.png',
    imagenCartaUrl: 'https://remoto/no-usar.png',
    ...overrides,
  };
}

function tecnico(overrides: Partial<Tecnico> = {}): Tecnico {
  return {
    id: 1067,
    nombre: 'Nombre',
    apellido: 'Apellido',
    nombreCompleto: 'Nombre Apellido',
    nombreComun: null,
    altura: 180,
    peso: 80,
    nacionId: 1,
    nacion: 'Nación',
    clubId: 1,
    club: 'Club',
    ligaId: 13,
    liga: 'Premier League',
    imagenUrl: 'https://remoto/no-usar.png',
    ...overrides,
  };
}

const entradaJugador = (j: Jugador): EntradaMiClub => ({
  tipo: 'jugador',
  jugador: j,
  origen: { tipo: 'liga', ligaId: j.ligaId },
  posicionElegida: 'ST',
});

const entradaTecnico = (t: Tecnico): EntradaMiClub => ({ tipo: 'tecnico', tecnico: t });

describe('fotoJugadorUrl / fotoTecnicoUrl', () => {
  it('arma la ruta local por id, no por el campo remoto del dataset', () => {
    expect(fotoJugadorUrl(1041)).toBe('/datos/imagenes/jugadores/1041.png');
    expect(fotoTecnicoUrl(1067)).toBe('/datos/imagenes/tecnicos/1067.png');
  });
});

describe('marcoCartaUrl', () => {
  it('calidad Icon -> marco Icon, sin importar el rating', () => {
    const entrada = entradaJugador(jugador({ calidad: 'Icon', rating: 99 }));
    expect(marcoCartaUrl(entrada)).toBe('/datos/imagenes/cartas-fondo/cards_bg_e_1_12_0.png');
  });

  it('rating >= 75 (no Icon) -> marco oro', () => {
    const entrada = entradaJugador(jugador({ calidad: 'Rare', rating: 75 }));
    expect(marcoCartaUrl(entrada)).toBe('/datos/imagenes/cartas-fondo/rare-oro.png');
  });

  it('rating < 75 -> marco plata', () => {
    const entrada = entradaJugador(jugador({ calidad: 'Rare', rating: 74 }));
    expect(marcoCartaUrl(entrada)).toBe('/datos/imagenes/cartas-fondo/rare-plata.png');
  });

  it('técnico -> siempre marco oro', () => {
    expect(marcoCartaUrl(entradaTecnico(tecnico()))).toBe(
      '/datos/imagenes/cartas-fondo/rare-oro.png',
    );
  });
});
