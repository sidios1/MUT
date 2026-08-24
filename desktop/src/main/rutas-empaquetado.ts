import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Sube desde este archivo compilado buscando el directorio hermano
 * `datos/` — mismo patrón que `shared/src/validate-data.ts`, para no
 * hardcodear una profundidad relativa fija entre `tsc --noEmit` (dev) y
 * `dist/main/rutas-empaquetado.js` (build).
 */
function resolverRutaDatosDev(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    const candidato = join(dir, 'datos');
    if (existsSync(join(candidato, 'jugadores_monopoly.json'))) return candidato;
    dir = dirname(dir);
  }
  throw new Error(`No se pudo localizar /datos subiendo desde ${import.meta.url}`);
}

/**
 * Ruta real de `/datos` en disco: el `extraResource` empaquetado junto al
 * `.exe` en producción, o el `/datos` hermano del monorepo en dev. No
 * importa `electron` a propósito (recibe el flag como parámetro) para que
 * `catalogo.ts` y sus tests sigan corriendo bajo vitest plano, sin runtime
 * de Electron — mismo patrón ya establecido en el resto de `main/`.
 */
export function resolverRutaDatos(empaquetado: boolean): string {
  if (empaquetado) return join(process.resourcesPath, 'datos');
  return resolverRutaDatosDev();
}

/** Ruta real de `client/dist` empaquetado como `extraResource`. Solo tiene sentido cuando `empaquetado`. */
export function resolverRutaCliente(): string {
  return join(process.resourcesPath, 'client');
}
