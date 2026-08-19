// Duplicado deliberado de MUT_ROOM_NAME (server/src/rooms/MutRoom.ts:12).
// El cliente no puede importar @mut/server: arrastraría @colyseus/core
// (server-only) al bundle del renderer — ver CLAUDE.md / plan de Fase 3.
export const NOMBRE_SALA = 'mut';
