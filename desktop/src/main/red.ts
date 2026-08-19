import { networkInterfaces } from 'node:os';

/** IPv4 no-internas de la máquina — las que un invitado en la misma LAN puede usar para conectarse al host. */
export function obtenerDireccionesIPv4Locales(): string[] {
  const interfaces = networkInterfaces();
  const direcciones: string[] = [];
  for (const nombre of Object.keys(interfaces)) {
    for (const info of interfaces[nombre] ?? []) {
      if (info.family === 'IPv4' && !info.internal) direcciones.push(info.address);
    }
  }
  return direcciones;
}
