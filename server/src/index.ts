import type { Jugador } from '@mut/shared';

// Placeholder de infraestructura: prueba que el link del workspace hacia
// @mut/shared resuelve.
export type { Jugador };
export const SERVER_READY = true;

export { startServer, type OpcionesServidor } from './servidor.js';
export { MUT_ROOM_NAME, MutRoom, MutRoomState, consoleLogger, type RoomLogger } from './rooms/index.js';
