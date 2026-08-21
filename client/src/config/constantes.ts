export const PUERTO_POR_DEFECTO = 2567;
export const CANTIDAD_JUGADORES_POR_DEFECTO = 2;

// Fase 9 va a exponer esto como control real del host (CLAUDE.md, "Reglas
// con implementación pendiente" #5) — hasta entonces, fijo.
export const TOTAL_RONDAS_PLACEHOLDER = 30;

// Duplicado a mano de SOBRES_INICIALES_POR_JUGADOR
// (server/src/engine/preparacion.ts) — el cliente no puede importar
// @mut/server (arrastraría @colyseus/core al bundle del renderer, mismo
// criterio que EstadoRed en colyseus/estadoRed.ts). Si cambia del lado
// servidor, hay que actualizar acá también.
export const SOBRES_INICIALES_POR_JUGADOR_CLIENTE = 6;
