import { LIGA_ID, LIGAS_PRINCIPALES } from '@mut/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { crearRngSemilla } from './rng.js';
import {
  clasificarPorTier,
  esPosicionElegible,
  marcarJugadorExtraido,
  marcarTecnicoExtraido,
  poolLigaPosicion,
  poolRestoDelMundo,
  poolTecnicos,
  primeraPosicionElegible,
  sortearJugadorLiga,
  sortearJugadorRestoDelMundo,
  sortearTecnico,
  tienePosicion,
} from './pools.js';
import {
  crearJugadorDePrueba,
  crearJugadorNoElegibleDePrueba,
  crearPoolLigaDePrueba,
  crearTecnicoDePrueba,
  reiniciarContadorDePrueba,
} from './testing/fixtures.js';

beforeEach(() => {
  reiniciarContadorDePrueba();
});

describe('esPosicionElegible / tienePosicion', () => {
  it('un jugador con únicamente CDM/LM/RM nunca es elegible', () => {
    const jugador = crearJugadorNoElegibleDePrueba();
    expect(esPosicionElegible(jugador)).toBe(false);
  });

  it('un jugador con al menos una de las 9 posiciones de formación es elegible', () => {
    const jugador = crearJugadorDePrueba({ posicion: 'CDM', posicionesPosibles: ['ST'] });
    expect(esPosicionElegible(jugador)).toBe(true);
    expect(tienePosicion(jugador, 'ST')).toBe(true);
    expect(tienePosicion(jugador, 'GK')).toBe(false);
  });
});

describe('primeraPosicionElegible', () => {
  it('prioriza la posición principal si es elegible', () => {
    const jugador = crearJugadorDePrueba({ posicion: 'ST', posicionesPosibles: ['CAM'] });
    expect(primeraPosicionElegible(jugador)).toBe('ST');
  });

  it('cae a posicionesPosibles si la principal no es elegible', () => {
    const jugador = crearJugadorDePrueba({ posicion: 'CDM', posicionesPosibles: ['LM', 'CAM'] });
    expect(primeraPosicionElegible(jugador)).toBe('CAM');
  });

  it('lanza si el jugador no es elegible para ninguna posición', () => {
    const jugador = crearJugadorNoElegibleDePrueba();
    expect(() => primeraPosicionElegible(jugador)).toThrow();
  });
});

describe('poolLigaPosicion', () => {
  it('filtra por liga, posición y unicidad global', () => {
    const noElegible = crearJugadorNoElegibleDePrueba({ ligaId: LIGA_ID.MLS });
    const otraLiga = crearJugadorDePrueba({ ligaId: LIGA_ID.SERIE_A, posicion: 'ST' });
    const correcto = crearJugadorDePrueba({ ligaId: LIGA_ID.MLS, posicion: 'ST' });
    const yaExtraido = crearJugadorDePrueba({ ligaId: LIGA_ID.MLS, posicion: 'ST' });

    const extraidos = new Set<number>([yaExtraido.id]);
    const pool = poolLigaPosicion(
      [noElegible, otraLiga, correcto, yaExtraido],
      extraidos,
      LIGA_ID.MLS,
      'ST',
    );

    expect(pool.map((j) => j.id)).toEqual([correcto.id]);
  });

  it('un jugador CDM/LM/RM-only nunca aparece en el pool de ninguna posición de la formación', () => {
    const noElegible = crearJugadorNoElegibleDePrueba({ ligaId: LIGA_ID.MLS });
    for (const posicion of ['GK', 'RB', 'CB', 'LB', 'CM', 'CAM', 'RW', 'ST', 'LW'] as const) {
      const pool = poolLigaPosicion([noElegible], new Set(), LIGA_ID.MLS, posicion);
      expect(pool).toHaveLength(0);
    }
  });
});

describe('poolRestoDelMundo', () => {
  it('excluye jugadores de las 8 ligas principales e incluye Icons y otras ligas', () => {
    const deLigaPrincipal = crearJugadorDePrueba({ ligaId: LIGA_ID.SERIE_A, posicion: 'ST' });
    const icon = crearJugadorDePrueba({ ligaId: LIGA_ID.ICONS, posicion: 'ST' });
    const ligaMenor = crearJugadorDePrueba({ ligaId: 99999, posicion: 'ST' });
    const noElegibleFueraDePrincipales = crearJugadorNoElegibleDePrueba({ ligaId: 99999 });

    const pool = poolRestoDelMundo(
      [deLigaPrincipal, icon, ligaMenor, noElegibleFueraDePrincipales],
      new Set(),
      LIGAS_PRINCIPALES,
    );

    expect(pool.map((j) => j.id).sort()).toEqual([icon.id, ligaMenor.id].sort());
  });
});

describe('poolTecnicos', () => {
  it('excluye técnicos ya extraídos', () => {
    const t1 = crearTecnicoDePrueba();
    const t2 = crearTecnicoDePrueba();
    const pool = poolTecnicos([t1, t2], new Set([t1.id]));
    expect(pool.map((t) => t.id)).toEqual([t2.id]);
  });
});

describe('unicidad global', () => {
  it('marcar un jugador extraído lo retira de todos los pools para el resto de la partida', () => {
    const jugador = crearJugadorDePrueba({
      ligaId: LIGA_ID.MLS,
      posicion: 'ST',
      posicionesPosibles: ['CAM'],
    });
    const extraidos = new Set<number>();

    expect(poolLigaPosicion([jugador], extraidos, LIGA_ID.MLS, 'ST')).toHaveLength(1);
    expect(poolLigaPosicion([jugador], extraidos, LIGA_ID.MLS, 'CAM')).toHaveLength(1);

    marcarJugadorExtraido(extraidos, jugador.id);

    expect(poolLigaPosicion([jugador], extraidos, LIGA_ID.MLS, 'ST')).toHaveLength(0);
    expect(poolLigaPosicion([jugador], extraidos, LIGA_ID.MLS, 'CAM')).toHaveLength(0);
  });

  it('marcar un técnico extraído lo retira del pool', () => {
    const tecnico = crearTecnicoDePrueba();
    const extraidos = new Set<number>();
    expect(poolTecnicos([tecnico], extraidos)).toHaveLength(1);
    marcarTecnicoExtraido(extraidos, tecnico.id);
    expect(poolTecnicos([tecnico], extraidos)).toHaveLength(0);
  });
});

describe('pool agotado — no rompe el motor', () => {
  const rng = crearRngSemilla(1);

  it('sortearJugadorLiga devuelve null sobre un pool vacío', () => {
    expect(sortearJugadorLiga([], false, rng)).toBeNull();
  });

  it('sortearJugadorRestoDelMundo devuelve null sobre un pool vacío', () => {
    expect(sortearJugadorRestoDelMundo([], rng)).toBeNull();
  });

  it('sortearTecnico devuelve null sobre un pool vacío', () => {
    expect(sortearTecnico([], rng)).toBeNull();
  });
});

describe('percentil relativo al pool específico (nunca global) — modo fallback', () => {
  // Ambos pools tienen rating máximo muy por debajo del piso absoluto de
  // Raro (84), así que ninguno sostiene modo híbrido y cae en fallback
  // percentil puro — el mismo mecanismo que existía antes de este cambio.
  it('el mismo rating cae en tiers distintos según el pool en el que se evalúe', () => {
    const poolBajo = Array.from({ length: 20 }, (_, i) => crearJugadorDePrueba({ rating: 30 + i }));
    const poolAlto = Array.from({ length: 20 }, (_, i) => crearJugadorDePrueba({ rating: 60 + i }));

    const objetivoBajo = poolBajo.find((j) => j.rating === 48);
    const objetivoAlto = poolAlto.find((j) => j.rating === 60);
    expect(objetivoBajo).toBeDefined();
    expect(objetivoAlto).toBeDefined();

    const tiersBajo = clasificarPorTier(poolBajo, 'ligaRegular');
    const tiersAlto = clasificarPorTier(poolAlto, 'ligaRegular');

    // rating 48 es de los más altos de poolBajo (30-49) -> cae en Raro.
    expect(tiersBajo.raro.some((j) => j.id === objetivoBajo?.id)).toBe(true);
    // rating 60 es el más bajo de poolAlto (60-79) -> cae en Malo.
    expect(tiersAlto.malo.some((j) => j.id === objetivoAlto?.id)).toBe(true);
  });
});

describe('sección 3.2 — piso absoluto de Raro (modo híbrido) vs. fallback percentil', () => {
  it('con candidatos suficientes ≥84, el tier Raro es exactamente ese subconjunto (100% >83)', () => {
    // 100 jugadores, ratings en bloques de 10 de 50 a 95 -> 30 con rating >= 84.
    const pool = crearPoolLigaDePrueba(LIGA_ID.MLS, ['ST'], 100);
    const { raro } = clasificarPorTier(pool, 'ligaRegular');
    expect(raro.length).toBe(30);
    expect(raro.every((j) => j.rating >= 84)).toBe(true);
  });

  it('con menos de 5 candidatos ≥84, degrada a fallback percentil (Raro puede incluir rating ≤83)', () => {
    const pool = [
      ...Array.from({ length: 96 }, () => crearJugadorDePrueba({ rating: 70 })),
      ...Array.from({ length: 4 }, () => crearJugadorDePrueba({ rating: 90 })),
    ];
    const { raro } = clasificarPorTier(pool, 'ligaRegular');
    // Fallback percentil puro (top 25%): 25 jugadores, mezcla de rating 70 y 90.
    expect(raro.length).toBe(25);
    expect(raro.some((j) => j.rating === 70)).toBe(true);
  });
});

describe('sorteo por tier — proporciones estadísticas (modo híbrido, piso absoluto activo)', () => {
  const pool = crearPoolLigaDePrueba(LIGA_ID.MLS, ['ST'], 100);
  const poolSt = pool; // 100 jugadores, ratings distribuidos en bloques parejos de a 10 (30 con rating >= 84)

  function tallyTiers(contexto: 'ligaRegular' | 'ligaMasCara' | 'restoDelMundo', n: number) {
    const rng = crearRngSemilla(2024);
    const { malo, normal, raro } = clasificarPorTier(poolSt, contexto);
    const idsMalo = new Set(malo.map((j) => j.id));
    const idsNormal = new Set(normal.map((j) => j.id));
    const idsRaro = new Set(raro.map((j) => j.id));
    const conteo = { malo: 0, normal: 0, raro: 0 };
    for (let i = 0; i < n; i++) {
      const extraido =
        contexto === 'restoDelMundo'
          ? sortearJugadorRestoDelMundo(poolSt, rng)
          : sortearJugadorLiga(poolSt, contexto === 'ligaMasCara', rng);
      expect(extraido).not.toBeNull();
      const id = extraido!.id;
      if (idsMalo.has(id)) conteo.malo++;
      else if (idsNormal.has(id)) conteo.normal++;
      else if (idsRaro.has(id)) conteo.raro++;
    }
    return conteo;
  }

  it('celda regular de liga sortea ~5/20/75 Malo/Normal/Raro', () => {
    const n = 4000;
    const conteo = tallyTiers('ligaRegular', n);
    expect(conteo.malo / n).toBeCloseTo(0.05, 1);
    expect(conteo.normal / n).toBeCloseTo(0.2, 1);
    expect(conteo.raro / n).toBeCloseTo(0.75, 1);
  });

  it('la celda más cara de la liga sortea ~5/15/80 Malo/Normal/Raro', () => {
    const n = 4000;
    const conteo = tallyTiers('ligaMasCara', n);
    expect(conteo.malo / n).toBeCloseTo(0.05, 1);
    expect(conteo.normal / n).toBeCloseTo(0.15, 1);
    expect(conteo.raro / n).toBeCloseTo(0.8, 1);
  });

  it('Resto del Mundo sortea ~10/20/70 Malo/Normal/Raro', () => {
    const n = 4000;
    const conteo = tallyTiers('restoDelMundo', n);
    expect(conteo.malo / n).toBeCloseTo(0.1, 1);
    expect(conteo.normal / n).toBeCloseTo(0.2, 1);
    expect(conteo.raro / n).toBeCloseTo(0.7, 1);
  });

  it('en modo híbrido, la mayoría de los resultados de celda regular tienen rating >83', () => {
    const rng = crearRngSemilla(999);
    const n = 2000;
    let gt83 = 0;
    for (let i = 0; i < n; i++) {
      const extraido = sortearJugadorLiga(poolSt, false, rng);
      expect(extraido).not.toBeNull();
      if (extraido!.rating > 83) gt83++;
    }
    expect(gt83 / n).toBeGreaterThan(0.5);
  });
});

describe('sorteo por tier — modo fallback (pool sin candidatos ≥84 suficientes)', () => {
  it('celda regular de liga con pool débil sortea ~20/35/45 Malo/Normal/Raro', () => {
    const pool = crearPoolLigaDePrueba(LIGA_ID.MLS, ['ST'], 8); // ratings 50..95, solo 1 por banda -> < 5 candidatos ≥84
    const rng = crearRngSemilla(2024);
    const { malo, normal, raro } = clasificarPorTier(pool, 'ligaRegular');
    expect(raro.length).toBeLessThan(5);
    const idsMalo = new Set(malo.map((j) => j.id));
    const idsNormal = new Set(normal.map((j) => j.id));
    const idsRaro = new Set(raro.map((j) => j.id));
    const conteo = { malo: 0, normal: 0, raro: 0 };
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const extraido = sortearJugadorLiga(pool, false, rng);
      expect(extraido).not.toBeNull();
      const id = extraido!.id;
      if (idsMalo.has(id)) conteo.malo++;
      else if (idsNormal.has(id)) conteo.normal++;
      else if (idsRaro.has(id)) conteo.raro++;
    }
    expect(conteo.malo / n).toBeCloseTo(0.2, 1);
    expect(conteo.normal / n).toBeCloseTo(0.35, 1);
    expect(conteo.raro / n).toBeCloseTo(0.45, 1);
  });
});

describe('sortearTecnico — sin tiers, uniforme sobre el pool completo', () => {
  it('cada técnico tiene una probabilidad aproximadamente igual de salir', () => {
    const tecnicos = Array.from({ length: 10 }, () => crearTecnicoDePrueba());
    const rng = crearRngSemilla(55);
    const conteo = new Map<number, number>();
    const n = 5000;
    for (let i = 0; i < n; i++) {
      const t = sortearTecnico(tecnicos, rng);
      expect(t).not.toBeNull();
      conteo.set(t!.id, (conteo.get(t!.id) ?? 0) + 1);
    }
    for (const tecnico of tecnicos) {
      const proporcion = (conteo.get(tecnico.id) ?? 0) / n;
      expect(proporcion).toBeCloseTo(0.1, 1);
    }
  });
});

describe('tier vacío pero pool no vacío degrada a sorteo uniforme', () => {
  it('si el tier sorteado no tiene candidatos, sortea del pool completo en vez de devolver null', () => {
    // Pool de un solo jugador: cualquier tier que "toque" por probabilidad
    // puede estar vacío salvo el que contiene a ese único jugador, pero el
    // sorteo nunca debe devolver null mientras el pool tenga candidatos.
    const unico = crearJugadorDePrueba({ rating: 70 });
    const rng = crearRngSemilla(77);
    for (let i = 0; i < 50; i++) {
      const resultado = sortearJugadorLiga([unico], false, rng);
      expect(resultado?.id).toBe(unico.id);
    }
  });
});
