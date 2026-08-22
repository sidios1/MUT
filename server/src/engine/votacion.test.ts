import type { CategoriaVotacion, GameState, SlotArmado } from '@mut/shared';
import { SLOTS_ARMADO } from '@mut/shared';
import { describe, expect, it } from 'vitest';
import { crearEstadoDePrueba, crearJugadorEnPartidaDePrueba } from './testing/estado.js';
import {
  calcularConteoCategorias,
  crearEstadoVotacion,
  votarCategoria,
  votarDesempateFinal,
} from './votacion.js';

/** Todas las categorías resueltas de antemano con ganadores fijos, salvo `slot`, dejada abierta con `candidatos`. */
function categoriaAbierta(slot: SlotArmado, candidatos: string[]): CategoriaVotacion {
  return { slot, candidatos, entradas: {}, votos: {}, ganadorId: null };
}

function categoriaResuelta(slot: SlotArmado, ganadorId: string): CategoriaVotacion {
  return { slot, candidatos: [ganadorId], entradas: {}, votos: {}, ganadorId };
}

function estadoEnVotacion(
  ordenAsientos: string[],
  categorias: CategoriaVotacion[],
  overridesJugadores: Record<string, boolean> = {},
): GameState {
  return crearEstadoDePrueba({
    jugadores: ordenAsientos.map((id) =>
      crearJugadorEnPartidaDePrueba({ id, quebrado: overridesJugadores[id] ?? false }),
    ),
    ordenAsientos,
    faseGlobal: 'votacion',
    votacion: { categorias, desempateFinal: null, ganadorFinalId: null },
  });
}

describe('crearEstadoVotacion', () => {
  it('arma las 12 categorías en el orden de SLOTS_ARMADO', () => {
    const estado = crearEstadoDePrueba({
      jugadores: [crearJugadorEnPartidaDePrueba({ id: 'j1' })],
      ordenAsientos: ['j1'],
      armado: { deadline: 0, asignaciones: { j1: {} }, listos: { j1: true } },
    });
    const votacion = crearEstadoVotacion(estado);
    expect(votacion.categorias.map((c) => c.slot)).toEqual([...SLOTS_ARMADO]);
  });
});

describe('votarCategoria', () => {
  it('resuelve por mayoría clara cuando todos votaron', () => {
    const estado = estadoEnVotacion(['j1', 'j2', 'j3'], [categoriaAbierta('DC', ['j1', 'j2'])]);
    expect(votarCategoria(estado, 'j1', 'DC', 'j1')).toBeNull();
    expect(votarCategoria(estado, 'j2', 'DC', 'j1')).toBeNull();
    expect(votarCategoria(estado, 'j3', 'DC', 'j2')).toBeNull();

    const categoria = estado.votacion!.categorias.find((c) => c.slot === 'DC')!;
    expect(categoria.ganadorId).toBe('j1');
    expect(estado.eventos.some((e) => e.tipo === 'categoriaResuelta' && e.ganadorId === 'j1')).toBe(
      true,
    );
  });

  it('empate: angosta candidatos a los empatados y resetea votos, sin límite de rondas', () => {
    const estado = estadoEnVotacion(['j1', 'j2'], [categoriaAbierta('DC', ['j1', 'j2'])]);
    votarCategoria(estado, 'j1', 'DC', 'j1');
    votarCategoria(estado, 'j2', 'DC', 'j2');

    const categoria = estado.votacion!.categorias.find((c) => c.slot === 'DC')!;
    expect(categoria.ganadorId).toBeNull();
    expect(categoria.candidatos).toEqual(['j1', 'j2']); // sigue empatado, misma revotación
    expect(categoria.votos).toEqual({});

    // Ronda de desempate: ahora sí hay mayoría.
    votarCategoria(estado, 'j1', 'DC', 'j1');
    votarCategoria(estado, 'j2', 'DC', 'j1');
    expect(categoria.ganadorId).toBe('j1');
  });

  it('rechaza votar por un candidato fuera del conjunto activo de la categoría', () => {
    const estado = estadoEnVotacion(['j1', 'j2', 'j3'], [categoriaAbierta('DC', ['j1', 'j2'])]);
    const error = votarCategoria(estado, 'j1', 'DC', 'j3');
    expect(error).not.toBeNull();
  });

  it('sobrescribe el voto de un jugador si vuelve a votar antes de que la categoría se resuelva', () => {
    const estado = estadoEnVotacion(['j1', 'j2', 'j3'], [categoriaAbierta('DC', ['j1', 'j2'])]);
    votarCategoria(estado, 'j1', 'DC', 'j1');
    votarCategoria(estado, 'j1', 'DC', 'j2'); // cambia de opinión
    votarCategoria(estado, 'j2', 'DC', 'j2');
    votarCategoria(estado, 'j3', 'DC', 'j2');

    const categoria = estado.votacion!.categorias.find((c) => c.slot === 'DC')!;
    expect(categoria.ganadorId).toBe('j2');
  });

  it('rechaza votar en una categoría ya resuelta', () => {
    const estado = estadoEnVotacion(['j1', 'j2'], [categoriaResuelta('DC', 'j1')]);
    const error = votarCategoria(estado, 'j1', 'DC', 'j1');
    expect(error).not.toBeNull();
  });

  it('un jugador en quiebra vota y puede ser candidato con normalidad', () => {
    const estado = estadoEnVotacion(['j1', 'j2'], [categoriaAbierta('DC', ['j1', 'j2'])], {
      j2: true,
    });
    votarCategoria(estado, 'j1', 'DC', 'j2');
    votarCategoria(estado, 'j2', 'DC', 'j2'); // el propio quebrado vota (autovoto permitido)
    const categoria = estado.votacion!.categorias.find((c) => c.slot === 'DC')!;
    expect(categoria.ganadorId).toBe('j2');
  });
});

describe('resultado final', () => {
  function categoriasCon(ganadores: Record<string, number>): CategoriaVotacion[] {
    const slots = [...SLOTS_ARMADO];
    const resultado: CategoriaVotacion[] = [];
    let i = 0;
    for (const [jugadorId, cantidad] of Object.entries(ganadores)) {
      for (let n = 0; n < cantidad; n++) {
        resultado.push(categoriaResuelta(slots[i++]!, jugadorId));
      }
    }
    while (resultado.length < slots.length) {
      resultado.push({ slot: slots[i++]!, candidatos: [], entradas: {}, votos: {}, ganadorId: null });
    }
    return resultado;
  }

  it('gana automático sin empate: la última categoría en resolverse dispara el fin de partida', () => {
    const categorias = categoriasCon({ j1: 7, j2: 3 });
    // Deja la última categoría (que decide el máximo) abierta a voto.
    const ultima = categorias[categorias.length - 1]!;
    categorias[categorias.length - 1] = categoriaAbierta(ultima.slot, ['j1', 'j2']);
    const estado = estadoEnVotacion(['j1', 'j2'], categorias);

    votarCategoria(estado, 'j1', ultima.slot, 'j1');
    expect(estado.faseGlobal).toBe('votacion'); // falta el voto de j2
    votarCategoria(estado, 'j2', ultima.slot, 'j1');

    expect(estado.faseGlobal).toBe('finalizado');
    expect(estado.votacion!.ganadorFinalId).toBe('j1');
    expect(estado.eventos.some((e) => e.tipo === 'resultadoFinal' && e.ganadorId === 'j1')).toBe(
      true,
    );
  });

  it('empate en categorías ganadas abre un desempate final, resuelto por voto directo', () => {
    const categorias = categoriasCon({ j1: 5, j2: 5 });
    const estado = estadoEnVotacion(['j1', 'j2'], categorias);
    // Todas las categorías ya están resueltas de entrada: forzar el chequeo
    // de resultado final tal como lo haría `venceFaseArmado`.
    const conteo = calcularConteoCategorias(estado.votacion!);
    expect(conteo).toEqual({ j1: 5, j2: 5 });

    // Simula lo que armado.ts hace al crear la votación: intenta resolver.
    // Acá lo ejercitamos indirectamente disparando un voto de categoría que
    // ya no puede cambiar nada (no quedan categorías abiertas) — en cambio
    // abrimos el desempate final a mano para probar votarDesempateFinal.
    estado.votacion!.desempateFinal = { empatados: ['j1', 'j2'], votos: {} };

    expect(votarDesempateFinal(estado, 'j1', 'j1')).toBeNull();
    expect(estado.faseGlobal).toBe('votacion'); // falta j2
    expect(votarDesempateFinal(estado, 'j2', 'j2')).toBeNull();

    // Empate persistente: se angosta a los mismos 2 y se resetea, sin límite de rondas.
    expect(estado.votacion!.desempateFinal).toEqual({ empatados: ['j1', 'j2'], votos: {} });
    expect(estado.faseGlobal).toBe('votacion');

    // Segunda ronda de desempate: ahora coinciden.
    votarDesempateFinal(estado, 'j1', 'j1');
    votarDesempateFinal(estado, 'j2', 'j1');
    expect(estado.faseGlobal).toBe('finalizado');
    expect(estado.votacion!.ganadorFinalId).toBe('j1');
  });

  it('rechaza votar el desempate por un candidato fuera de los empatados', () => {
    const estado = estadoEnVotacion(['j1', 'j2', 'j3'], categoriasCon({ j1: 4, j2: 4, j3: 2 }));
    estado.votacion!.desempateFinal = { empatados: ['j1', 'j2'], votos: {} };
    const error = votarDesempateFinal(estado, 'j1', 'j3');
    expect(error).not.toBeNull();
  });
});
