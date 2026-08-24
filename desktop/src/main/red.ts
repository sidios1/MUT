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

// TODO(post-Fase-10, opcional): para jugar contra invitados fuera de la LAN
// sin abrir puertos manualmente en el router, acá es donde iría la opción de
// exponer el puerto de Colyseus vía un túnel (ngrok / Playit.gg) — el host
// pegaría la URL pública que devuelve el túnel en vez de (o junto a) estas
// IPs locales. No implementado: agrega una dependencia externa y un service
// de terceros, fuera de alcance de la Fase 10 (build local portátil).
