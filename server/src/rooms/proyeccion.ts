import type { GameState } from '@mut/shared';

/**
 * `GameState` sin `catalogo` (~4200 jugadores + técnicos — el cliente ya
 * tiene ese dataset empaquetado localmente, sección "Decisiones técnicas"
 * de CLAUDE.md) y con los `Set<number>` de `pools` convertidos a `number[]`
 * (no son serializables por `JSON.stringify` tal cual). El resto de los
 * campos viaja completo: son chicos (hasta 12 cartas por jugador, 40
 * celdas) y no vale la pena resolverlos a ids todavía.
 */
export type EstadoRed = Omit<GameState, 'catalogo' | 'pools'> & {
  pools: {
    jugadoresExtraidos: number[];
    tecnicosExtraidos: number[];
  };
};

export function proyectarEstadoRed(estado: GameState): EstadoRed {
  const { catalogo, pools, ...resto } = estado;
  void catalogo;
  return {
    ...resto,
    pools: {
      jugadoresExtraidos: [...pools.jugadoresExtraidos],
      tecnicosExtraidos: [...pools.tecnicosExtraidos],
    },
  };
}
