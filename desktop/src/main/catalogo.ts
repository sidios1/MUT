import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CatalogoDatos, ClubesDataset, JugadoresDataset, TecnicosDataset } from '@mut/shared';
import { resolverRutaDatos } from './rutas-empaquetado.js';

function loadJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf-8')) as T;
}

let catalogoCacheado: CatalogoDatos | null = null;

/** Lee (una sola vez, cacheado) el catálogo de jugadores/técnicos/clubes desde /datos, de solo lectura. */
export function cargarCatalogoDesdeDisco(empaquetado = false): CatalogoDatos {
  if (catalogoCacheado) return catalogoCacheado;
  const datosDir = resolverRutaDatos(empaquetado);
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
