import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  Club,
  ClubesDataset,
  Jugador,
  JugadoresDataset,
  TecnicosDataset,
} from './types/index.js';

/**
 * Sube desde este archivo buscando el directorio hermano `datos/` que
 * contenga jugadores_monopoly.json, en vez de hardcodear una profundidad
 * relativa fija.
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

function findDuplicateIds(items: { id: number }[]): number[] {
  const counts = new Map<number, number>();
  for (const item of items) counts.set(item.id, (counts.get(item.id) ?? 0) + 1);
  return [...counts.entries()].filter(([, count]) => count > 1).map(([id]) => id);
}

function ligaIdsSinClub(ligaIds: number[], clubLigaIds: Set<number>): Set<number> {
  return new Set(ligaIds.filter((id) => !clubLigaIds.has(id)));
}

function jugadorPosicionVacia(j: Jugador): boolean {
  return !j.posicion || j.posicion.trim() === '';
}

function jugadorPosicionesPosiblesVacia(j: Jugador): boolean {
  return !Array.isArray(j.posicionesPosibles) || j.posicionesPosibles.length === 0;
}

function formatIdList(ids: number[] | Set<number>, max = 20): string {
  const list = [...ids];
  const shown = list.slice(0, max).join(', ');
  return list.length > max ? `${shown}, ... (+${list.length - max} más)` : shown || '(ninguno)';
}

function main(): void {
  const datosDir = resolveDatosDir();

  const jugadoresDs = loadJson<JugadoresDataset>(join(datosDir, 'jugadores_monopoly.json'));
  const tecnicosDs = loadJson<TecnicosDataset>(join(datosDir, 'tecnicos_monopoly.json'));
  const clubesDs = loadJson<ClubesDataset>(join(datosDir, 'clubes_monopoly.json'));

  if (!Array.isArray(jugadoresDs.jugadores)) {
    throw new Error('jugadores_monopoly.json no tiene un array "jugadores" válido');
  }
  if (!Array.isArray(tecnicosDs.tecnicos)) {
    throw new Error('tecnicos_monopoly.json no tiene un array "tecnicos" válido');
  }
  if (!Array.isArray(clubesDs.clubes)) {
    throw new Error('clubes_monopoly.json no tiene un array "clubes" válido');
  }

  const jugadores = jugadoresDs.jugadores;
  const tecnicos = tecnicosDs.tecnicos;
  const clubes: Club[] = clubesDs.clubes;

  console.log('=== Monopoly Ultimate Team — validación de datos ===\n');

  console.log('--- Conteos cargados ---');
  console.log(`jugadores: ${jugadores.length} (total declarado: ${jugadoresDs.total})`);
  console.log(`tecnicos:  ${tecnicos.length} (total declarado: ${tecnicosDs.total})`);
  console.log(`clubes:    ${clubes.length} (total declarado: ${clubesDs.total})`);

  console.log('\n--- IDs duplicados ---');
  const dupJugadores = findDuplicateIds(jugadores);
  const dupTecnicos = findDuplicateIds(tecnicos);
  const dupClubes = findDuplicateIds(clubes);
  console.log(`jugadores: ${dupJugadores.length} ids duplicados — ${formatIdList(dupJugadores)}`);
  console.log(`tecnicos:  ${dupTecnicos.length} ids duplicados — ${formatIdList(dupTecnicos)}`);
  console.log(`clubes:    ${dupClubes.length} ids duplicados — ${formatIdList(dupClubes)}`);

  console.log('\n--- ligaId sin club correspondiente (join por ligaId, no por string liga) ---');
  const clubLigaIds = new Set(clubes.map((c) => c.ligaId));
  const jugadorLigaIdsSinClub = ligaIdsSinClub(
    jugadores.map((j) => j.ligaId),
    clubLigaIds,
  );
  const tecnicoLigaIdsSinClub = ligaIdsSinClub(
    tecnicos.map((t) => t.ligaId),
    clubLigaIds,
  );
  console.log(
    `[INFO] jugadores: ${jugadorLigaIdsSinClub.size} valores de ligaId sin club en clubes.json — ` +
      `${formatIdList(jugadorLigaIdsSinClub)}`,
  );
  console.log(
    '        Esperado: jugadores_monopoly.json cubre muchas más ligas de scrape que las 10 ' +
      'presentes en clubes_monopoly.json. Las ligas "de más" son justamente las que alimentan ' +
      'las celdas "Resto del Mundo" (REGLAS_MONOPOLY_ULTIMATE_TEAM.md, sección 2). No es un bug de datos.',
  );
  console.log(
    `[INFO] tecnicos:  ${tecnicoLigaIdsSinClub.size} valores de ligaId sin club en clubes.json — ` +
      `${formatIdList(tecnicoLigaIdsSinClub)}`,
  );

  console.log('\n--- posicion / posicionesPosibles vacíos (jugadores) ---');
  const posicionVacia = jugadores.filter(jugadorPosicionVacia);
  const posicionesPosiblesVacia = jugadores.filter(jugadorPosicionesPosiblesVacia);
  console.log(
    `posicion vacía: ${posicionVacia.length} — ${formatIdList(posicionVacia.map((j) => j.id))}`,
  );
  console.log(
    `posicionesPosibles vacía: ${posicionesPosiblesVacia.length} — ` +
      `${formatIdList(posicionesPosiblesVacia.map((j) => j.id))}`,
  );

  console.log('\n=== Fin de la validación ===');
}

try {
  main();
} catch (err) {
  console.error('[ERROR] Falla al cargar/validar los datos:', err);
  process.exitCode = 1;
}
