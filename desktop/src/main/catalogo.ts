import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CatalogoDatos, ClubesDataset, JugadoresDataset, TecnicosDataset } from '@mut/shared';

/**
 * Sube desde este archivo compilado buscando el directorio hermano
 * `datos/` — mismo patrón que `shared/src/validate-data.ts`, para no
 * hardcodear una profundidad relativa fija entre `tsc --noEmit` (dev) y
 * `dist/main/catalogo.js` (build).
 */
function resolveDatosDir(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    const candidate = join(dir, 'datos');
    if (existsSync(join(candidate, 'jugadores_monopoly.json'))) return candidate;
    dir = dirname(dir);
  }
  throw new Error(`No se pudo localizar /datos subiendo desde ${import.meta.url}`);
}

function loadJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf-8')) as T;
}

let catalogoCacheado: CatalogoDatos | null = null;

/** Lee (una sola vez, cacheado) el catálogo de jugadores/técnicos/clubes desde /datos, de solo lectura. */
export function cargarCatalogoDesdeDisco(): CatalogoDatos {
  if (catalogoCacheado) return catalogoCacheado;
  const datosDir = resolveDatosDir();
  const jugadoresDs = loadJson<JugadoresDataset>(join(datosDir, 'jugadores_monopoly.json'));
  const tecnicosDs = loadJson<TecnicosDataset>(join(datosDir, 'tecnicos_monopoly.json'));
  const clubesDs = loadJson<ClubesDataset>(join(datosDir, 'clubes_monopoly.json'));
  catalogoCacheado = {
    jugadores: jugadoresDs.jugadores,
    tecnicos: tecnicosDs.tecnicos,
    clubes: clubesDs.clubes,
  };
  return catalogoCacheado;
}
