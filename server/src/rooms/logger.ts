/**
 * Interfaz mínima de logging que la Room usa para dejar un rastro de cada
 * acción aplicada/rechazada — pensado para poder reconstruir una partida
 * completa en debugging posterior (crearEstadoInicial + la secuencia de
 * acciones logueadas). El destino real (archivo, stdout, etc.) es decisión
 * de quien arranca el servidor (el proceso de Electron del host, que es
 * quien conoce la carpeta de datos del usuario) — `/server` no hardcodea
 * rutas de filesystem.
 */
export interface RoomLogger {
  info(mensaje: string, meta?: Record<string, unknown>): void;
}

export const consoleLogger: RoomLogger = {
  info(mensaje, meta) {
    console.log(JSON.stringify({ ts: new Date().toISOString(), mensaje, ...meta }));
  },
};
