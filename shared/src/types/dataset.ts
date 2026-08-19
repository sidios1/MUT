import type { Jugador } from './jugador.js';
import type { Tecnico } from './tecnico.js';
import type { Club } from './club.js';

interface DatasetMeta {
  generadoEl: string;
  fuente: string;
  /**
   * Forma distinta por archivo (jugadores/tecnicos/clubes cada uno trae
   * sus propias claves) — es metadata de scrape, no un contrato estable,
   * así que no se modela campo a campo.
   */
  filtrosAplicados: Record<string, unknown>;
  total: number;
}

export interface JugadoresDataset extends DatasetMeta {
  jugadores: Jugador[];
}

export interface TecnicosDataset extends DatasetMeta {
  tecnicos: Tecnico[];
}

export interface ClubesDataset extends DatasetMeta {
  clubes: Club[];
}
