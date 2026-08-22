import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ClubesDataset, JugadoresDataset, TecnicosDataset } from '@mut/shared';
import { FORMACION_POSICIONES, LIGAS_PRINCIPALES } from '@mut/shared';
import { describe, expect, it } from 'vitest';
import { poolLigaPosicion, poolRestoDelMundo, poolTecnicos } from './pools.js';
import { crearEstadoInicial } from './preparacion.js';
import { crearRngSemilla } from './rng.js';

/**
 * Test de integración con el dataset real de /datos (solo lectura, nunca
 * modificado) — sanity check a escala completa, no reemplaza los tests
 * unitarios con fixtures chicos. Mismo patrón de localización de /datos que
 * shared/src/validate-data.ts.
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

const datosDir = resolveDatosDir();
const jugadoresDataset = loadJson<JugadoresDataset>(join(datosDir, 'jugadores_monopoly.json'));
const tecnicosDataset = loadJson<TecnicosDataset>(join(datosDir, 'tecnicos_monopoly.json'));
const clubesDataset = loadJson<ClubesDataset>(join(datosDir, 'clubes_monopoly.json'));

describe('dataset real — crearEstadoInicial a escala completa', () => {
  it('no explota con los 4200 jugadores, 27 técnicos y 207 clubes reales', () => {
    expect(() =>
      crearEstadoInicial(
        jugadoresDataset.jugadores,
        tecnicosDataset.tecnicos,
        clubesDataset.clubes,
        ['Ana', 'Beto', 'Carlos'],
        { totalRondas: 10 },
        crearRngSemilla(1),
      ),
    ).not.toThrow();
  });
});

describe('dataset real — cobertura de pools', () => {
  it('cada combinación liga principal × posición de formación tiene al menos 1 candidato elegible', () => {
    const faltantes: string[] = [];
    for (const ligaId of LIGAS_PRINCIPALES) {
      for (const posicion of FORMACION_POSICIONES) {
        const pool = poolLigaPosicion(jugadoresDataset.jugadores, new Set(), ligaId, posicion);
        if (pool.length === 0) faltantes.push(`liga ${ligaId} / posición ${posicion}`);
      }
    }
    expect(faltantes).toEqual([]);
  });

  it('el pool de Resto del Mundo no está vacío', () => {
    const pool = poolRestoDelMundo(jugadoresDataset.jugadores, new Set(), LIGAS_PRINCIPALES);
    expect(pool.length).toBeGreaterThan(0);
  });

  it('el pool de técnicos tiene los 27 técnicos', () => {
    const pool = poolTecnicos(tecnicosDataset.tecnicos, new Set());
    expect(pool).toHaveLength(27);
  });
});
