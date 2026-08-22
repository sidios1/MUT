import type { Club, GameState } from '@mut/shared';

/**
 * Duplicado deliberado de `EstadoRed` (server/src/rooms/proyeccion.ts). El
 * cliente no puede importar `@mut/server` (arrastraría `@colyseus/core` al
 * bundle del renderer — mismo criterio que `NOMBRE_SALA` en
 * `colyseus/constantes.ts`). `room.state.estadoRedJson` es el JSON de este
 * shape; se parsea con `JSON.parse(...) as EstadoRed`.
 */
export type EstadoRed = Omit<GameState, 'catalogo' | 'pools'> & {
  pools: {
    jugadoresExtraidos: number[];
    tecnicosExtraidos: number[];
  };
  clubesDisponibles: Club[];
};
