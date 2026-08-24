export const PUERTO_POR_DEFECTO = 2567;
export const CANTIDAD_JUGADORES_POR_DEFECTO = 2;

// Defaults de UI para la pantalla de configuración de host (Fase 9), no
// límites del reglamento — REGLAS_MONOPOLY_ULTIMATE_TEAM.md no define
// cotas numéricas para rondas ni minutos de armado, el host puede
// editarlos libremente.
export const TOTAL_RONDAS_POR_DEFECTO = 30;

// Duplicado a mano de MINUTOS_ARMADO_POR_DEFECTO
// (server/src/engine/armado.ts) — el cliente no puede importar
// @mut/server, mismo criterio que SOBRES_INICIALES_POR_JUGADOR_CLIENTE
// más abajo. Si cambia del lado servidor, hay que actualizar acá también.
export const MINUTOS_ARMADO_POR_DEFECTO = 5;

// Duplicado a mano de SOBRES_INICIALES_POR_JUGADOR
// (server/src/engine/preparacion.ts) — el cliente no puede importar
// @mut/server (arrastraría @colyseus/core al bundle del renderer, mismo
// criterio que EstadoRed en colyseus/estadoRed.ts). Si cambia del lado
// servidor, hay que actualizar acá también.
export const SOBRES_INICIALES_POR_JUGADOR_CLIENTE = 6;
