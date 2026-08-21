import { describe, expect, it } from 'vitest';
import { LIGA_ID, LIGAS_PRINCIPALES } from '@mut/shared';
import type { EntradaMiClub, Jugador, Tecnico } from '@mut/shared';
import { ACENTO_RESTO_DEL_MUNDO, ACENTO_TECNICO, acentoEntrada, colorLiga } from './paletaLigas.js';

const jugadorMinimo = { id: 1, nombreCompleto: 'X' } as Jugador;
const tecnicoMinimo = { id: 1, nombreCompleto: 'X' } as Tecnico;

describe('acentoEntrada', () => {
  it('técnico -> ACENTO_TECNICO', () => {
    const entrada: EntradaMiClub = { tipo: 'tecnico', tecnico: tecnicoMinimo };
    expect(acentoEntrada(entrada, LIGAS_PRINCIPALES)).toBe(ACENTO_TECNICO);
  });

  it('jugador de liga -> mismo color que colorLiga para esa liga', () => {
    const entrada: EntradaMiClub = {
      tipo: 'jugador',
      jugador: jugadorMinimo,
      origen: { tipo: 'liga', ligaId: LIGA_ID.LA_LIGA },
      posicionElegida: 'ST',
    };
    expect(acentoEntrada(entrada, LIGAS_PRINCIPALES)).toBe(
      colorLiga(LIGA_ID.LA_LIGA, LIGAS_PRINCIPALES),
    );
  });

  it('jugador de resto del mundo -> ACENTO_RESTO_DEL_MUNDO', () => {
    const entrada: EntradaMiClub = {
      tipo: 'jugador',
      jugador: jugadorMinimo,
      origen: { tipo: 'restoDelMundo' },
      posicionElegida: 'ST',
    };
    expect(acentoEntrada(entrada, LIGAS_PRINCIPALES)).toBe(ACENTO_RESTO_DEL_MUNDO);
  });

  it('ACENTO_TECNICO y ACENTO_RESTO_DEL_MUNDO no colisionan con ninguna COLORES_LIGA', () => {
    const coloresDeLiga = LIGAS_PRINCIPALES.map((id) => colorLiga(id, LIGAS_PRINCIPALES));
    expect(coloresDeLiga).not.toContain(ACENTO_TECNICO);
    expect(coloresDeLiga).not.toContain(ACENTO_RESTO_DEL_MUNDO);
  });
});
