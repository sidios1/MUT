import {
  SLOTS_ARMADO,
  type CategoriaVotacion,
  type EstadoVotacion,
  type GameState,
  type SlotArmado,
} from '@mut/shared';

/**
 * Sección 7 — votación: 12 categorías (una por slot), todos contra todos,
 * voto libre, autovoto permitido. Un slot vacío para todos "pierde
 * automáticamente, no compite" (0 candidatos, sin votación). Con un único
 * candidato gana automático (nadie con quien competir). Con 2+, se abre a
 * voto: cuando todos `ordenAsientos` votaron, si hay máximo único se
 * resuelve la categoría; si hay empate, se angosta `candidatos` a los
 * empatados y se resetea `votos` (nueva ronda, sin límite).
 */
export function crearEstadoVotacion(estado: GameState): EstadoVotacion {
  const asignaciones = estado.armado?.asignaciones ?? {};
  const categorias: CategoriaVotacion[] = SLOTS_ARMADO.map((slot) => {
    const candidatos = estado.ordenAsientos.filter((id) => asignaciones[id]?.[slot] !== undefined);
    const entradas: CategoriaVotacion['entradas'] = {};
    for (const id of candidatos) {
      entradas[id] = asignaciones[id]![slot]!;
    }
    return {
      slot,
      candidatos,
      entradas,
      votos: {},
      ganadorId: candidatos.length === 1 ? candidatos[0]! : null,
    };
  });
  return { categorias, desempateFinal: null, ganadorFinalId: null };
}

function categoriaResuelta(categoria: CategoriaVotacion): boolean {
  return categoria.ganadorId !== null || categoria.candidatos.length === 0;
}

function ganadoresPorMayoria(votos: Record<string, string>): string[] {
  const conteo = new Map<string, number>();
  for (const candidatoId of Object.values(votos)) {
    conteo.set(candidatoId, (conteo.get(candidatoId) ?? 0) + 1);
  }
  const max = Math.max(...conteo.values());
  return [...conteo.entries()].filter(([, n]) => n === max).map(([id]) => id);
}

function resolverCategoriaSiCorresponde(estado: GameState, categoria: CategoriaVotacion): void {
  if (Object.keys(categoria.votos).length < estado.ordenAsientos.length) return;
  const ganadores = ganadoresPorMayoria(categoria.votos);
  if (ganadores.length === 1) {
    categoria.ganadorId = ganadores[0]!;
    estado.eventos.push({
      tipo: 'categoriaResuelta',
      slot: categoria.slot,
      ganadorId: ganadores[0]!,
    });
  } else {
    // Empate: revotación solo entre los empatados, sin límite de rondas.
    categoria.candidatos = ganadores;
    categoria.votos = {};
  }
}

export function votarCategoria(
  estado: GameState,
  jugadorId: string,
  slot: SlotArmado,
  candidatoId: string,
): string | null {
  if (!estado.votacion) return 'No estamos en la fase de votación';
  if (!estado.ordenAsientos.includes(jugadorId)) return 'Jugador desconocido';
  const categoria = estado.votacion.categorias.find((c) => c.slot === slot);
  if (!categoria) return 'Categoría desconocida';
  if (categoriaResuelta(categoria)) return 'Esa categoría ya está resuelta';
  if (!categoria.candidatos.includes(candidatoId)) {
    return 'Ese candidato no compite en esta ronda de la categoría';
  }

  categoria.votos[jugadorId] = candidatoId;
  resolverCategoriaSiCorresponde(estado, categoria);
  intentarResolverResultadoFinal(estado);
  return null;
}

export function votarDesempateFinal(
  estado: GameState,
  jugadorId: string,
  candidatoId: string,
): string | null {
  const desempate = estado.votacion?.desempateFinal;
  if (!estado.votacion || !desempate) return 'No hay desempate final en curso';
  if (!estado.ordenAsientos.includes(jugadorId)) return 'Jugador desconocido';
  if (!desempate.empatados.includes(candidatoId)) {
    return 'Ese candidato no compite en este desempate';
  }

  desempate.votos[jugadorId] = candidatoId;
  if (Object.keys(desempate.votos).length < estado.ordenAsientos.length) return null;

  const ganadores = ganadoresPorMayoria(desempate.votos);
  if (ganadores.length === 1) {
    estado.votacion.ganadorFinalId = ganadores[0]!;
    estado.faseGlobal = 'finalizado';
    estado.eventos.push({ tipo: 'resultadoFinal', ganadorId: ganadores[0]! });
  } else {
    desempate.empatados = ganadores;
    desempate.votos = {};
  }
  return null;
}

/** Categorías ganadas por jugadorId — se deriva siempre, nunca se persiste. */
export function calcularConteoCategorias(votacion: EstadoVotacion): Record<string, number> {
  const conteo: Record<string, number> = {};
  for (const categoria of votacion.categorias) {
    if (categoria.ganadorId === null) continue;
    conteo[categoria.ganadorId] = (conteo[categoria.ganadorId] ?? 0) + 1;
  }
  return conteo;
}

/**
 * Se llama después de cada voto de categoría, y una vez al crear el estado
 * de votación (por si todas las categorías quedan auto-resueltas con 0/1
 * candidato y no hace falta ningún voto). No-op mientras falten categorías
 * por resolver o si ya hay un desempate final en curso (`votarDesempateFinal`
 * se hace cargo de esa resolución).
 */
export function intentarResolverResultadoFinal(estado: GameState): void {
  const votacion = estado.votacion;
  if (!votacion || votacion.ganadorFinalId !== null || votacion.desempateFinal !== null) return;
  if (!votacion.categorias.every(categoriaResuelta)) return;

  const conteo = calcularConteoCategorias(votacion);
  const maxCategorias = Math.max(0, ...estado.ordenAsientos.map((id) => conteo[id] ?? 0));
  const empatados = estado.ordenAsientos.filter((id) => (conteo[id] ?? 0) === maxCategorias);

  if (empatados.length === 1) {
    votacion.ganadorFinalId = empatados[0]!;
    estado.faseGlobal = 'finalizado';
    estado.eventos.push({ tipo: 'resultadoFinal', ganadorId: empatados[0]! });
  } else {
    votacion.desempateFinal = { empatados, votos: {} };
  }
}
