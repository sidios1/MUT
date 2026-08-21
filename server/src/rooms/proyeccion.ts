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

/**
 * El HUD de la fase 4 solo necesita los últimos 3 eventos — el motor
 * acumula el historial completo internamente (útil para tests), pero el
 * wire se recorta acá para no hacer crecer `estadoRedJson` sin techo con la
 * duración de la partida (ver "Pendiente de vigilar" en CLAUDE.md, Fase 2).
 */
const N_EVENTOS_RED = 3;

export function proyectarEstadoRed(estado: GameState): EstadoRed {
  const { catalogo, pools, eventos, ...resto } = estado;
  void catalogo;
  return {
    ...resto,
    eventos: eventos.slice(-N_EVENTOS_RED),
    pools: {
      jugadoresExtraidos: [...pools.jugadoresExtraidos],
      tecnicosExtraidos: [...pools.tecnicosExtraidos],
    },
  };
}
