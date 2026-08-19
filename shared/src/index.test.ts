import { describe, expect, it } from 'vitest';
import type { Club, Jugador, Tecnico } from './index.js';

describe('shared types', () => {
  it('Jugador compila contra un fixture real conocido', () => {
    const j: Jugador = {
      id: 237067,
      assetId: 237067,
      nombre: 'Edson',
      apellido: 'Arantes Nascimento',
      nombreCompleto: 'Edson Arantes Nascimento',
      rating: 95,
      posicion: 'CAM',
      posicionesPosibles: ['CAM', 'ST'],
      ligaId: 2118,
      liga: 'Icons',
      nacionId: 54,
      nacion: 'Brazil',
      clubId: 112658,
      club: null,
      rareflag: 12,
      calidad: 'Icon',
      skillMoves: 4,
      pieMalo: 4,
      pieBueno: 1,
      precioConsola: 0,
      precioPc: 344000,
      year: 2026,
      imagenJugadorUrl: 'https://futmind.com/images/fifa2026/players/237067.png',
      imagenCartaUrl: 'https://futmind.com/images/fifa2026/rarities/cards_bg_e_1_12_0.png',
    };
    expect(j.calidad).toBe('Icon');
  });

  it('Tecnico compila contra un fixture real conocido', () => {
    const t: Tecnico = {
      id: 1067,
      nombre: 'Antonio',
      apellido: 'Conte',
      nombreCompleto: 'Antonio Conte',
      nombreComun: null,
      altura: 178,
      peso: 73,
      nacionId: 27,
      nacion: 'Italy',
      clubId: 48,
      club: 'Napoli',
      ligaId: 31,
      liga: 'Serie A TIM',
      imagenUrl:
        'https://generacion-fut.ams3.cdn.digitaloceanspaces.com/game_assets/fc25/managers/1067.png',
    };
    expect(t.club).toBe('Napoli');
  });

  it('Club compila contra un fixture real conocido', () => {
    const c: Club = {
      id: 169,
      nombre: '1. FSV Mainz 05',
      nombreOficial: '1. FSV Mainz 05',
      ligaId: 19,
      liga: 'Bundesliga',
      nacionId: 21,
      imagenClaraUrl:
        'https://generacion-fut.ams3.cdn.digitaloceanspaces.com/game_assets/fc25/clubs/light/169.png',
      imagenOscuraUrl:
        'https://generacion-fut.ams3.cdn.digitaloceanspaces.com/game_assets/fc25/clubs/dark/169.png',
    };
    expect(c.liga).toBe('Bundesliga');
  });
});
