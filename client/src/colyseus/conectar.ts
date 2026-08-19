import { Client } from 'colyseus.js';
import type { Room } from 'colyseus.js';
import type { CatalogoDatos, ConfiguracionPartida } from '@mut/shared';
import { NOMBRE_SALA } from './constantes.js';

/**
 * Único campo sincronizado por MutRoomState (server/src/rooms/MutRoomState.ts).
 * No se importa la clase Schema real: colyseus.js reconstruye el schema por
 * reflection cuando joinOrCreate se llama sin un 3er argumento rootSchema.
 */
export interface EstadoSalaMut {
  estadoRedJson: string;
}

export interface OpcionesConectarHost {
  ip: string;
  puerto: number;
  nombre: string;
  cantidadJugadores: number;
  configuracion: ConfiguracionPartida;
  catalogo: CatalogoDatos;
  seed?: number;
}

export interface OpcionesConectarInvitado {
  ip: string;
  puerto: number;
  nombre: string;
}

export function construirUrlWs(ip: string, puerto: number): string {
  return `ws://${ip}:${puerto}`;
}

export async function conectarComoHost(
  opciones: OpcionesConectarHost,
): Promise<Room<EstadoSalaMut>> {
  const client = new Client(construirUrlWs(opciones.ip, opciones.puerto));
  return client.joinOrCreate<EstadoSalaMut>(NOMBRE_SALA, {
    nombre: opciones.nombre,
    catalogo: opciones.catalogo,
    configuracion: opciones.configuracion,
    cantidadJugadores: opciones.cantidadJugadores,
    seed: opciones.seed,
  });
}

export async function conectarComoInvitado(
  opciones: OpcionesConectarInvitado,
): Promise<Room<EstadoSalaMut>> {
  const client = new Client(construirUrlWs(opciones.ip, opciones.puerto));
  return client.joinOrCreate<EstadoSalaMut>(NOMBRE_SALA, { nombre: opciones.nombre });
}
