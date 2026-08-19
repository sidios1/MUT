import { Server } from '@colyseus/core';
import { Encoder } from '@colyseus/schema';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { MUT_ROOM_NAME, MutRoom, type OpcionesCreacion, type RoomLogger } from './rooms/index.js';

export interface OpcionesServidor {
  logger?: RoomLogger;
}

// El default de @colyseus/schema es 8KB. `estadoRedJson` es todo GameState
// serializado (celdas, jugadores con su `miClub` completo, mazoPrensa,
// etc.) y supera eso apenas hay unas pocas cartas en juego — sin esto,
// cada partida real dispara warnings de "buffer overflow" y un
// re-encode extra por partida (no es un bug de datos: @colyseus/schema
// reencodea automáticamente al tamaño correcto, pero vale evitar el ruido
// y el costo de más de una resize por partida).
Encoder.BUFFER_SIZE = 64 * 1024;

/**
 * Arranca el servidor de Colyseus embebido. Quien invoca esto es el proceso
 * de Electron del host — no hay servicio deployado aparte ni URL pública.
 */
export async function startServer(
  puerto: number,
  opciones: OpcionesServidor = {},
): Promise<{ stop: () => Promise<void> }> {
  // `gracefullyShutdown: false` evita que Colyseus instale su propio
  // `process.on('uncaughtException', ...)` global, que por defecto llama
  // `process.exit(1)` ante cualquier excepción no capturada en todo el
  // proceso — inaceptable acá porque este servidor vive embebido en el
  // mismo proceso de Electron que la UI del host (un error no relacionado
  // en el resto de la app mataría el proceso entero). El ciclo de vida del
  // servidor lo maneja únicamente `startServer`/`stop`.
  const gameServer = new Server({
    transport: new WebSocketTransport(),
    gracefullyShutdown: false,
  });
  // Colyseus tipa `defaultOptions` como el tipo completo de las options de
  // `onCreate`, pero en runtime solo se mergean con lo que mande el cliente
  // que crea la room — acá solo queremos default-ear `logger`.
  gameServer.define(MUT_ROOM_NAME, MutRoom, { logger: opciones.logger } as unknown as OpcionesCreacion);
  await gameServer.listen(puerto);

  return {
    stop: () => gameServer.gracefullyShutdown(false),
  };
}
