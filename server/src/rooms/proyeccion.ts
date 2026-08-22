import type { Club, EstadoArmado, GameState, ReferenciaEntrada, SlotArmado } from '@mut/shared';

/**
 * `GameState` sin `catalogo` (~4200 jugadores + técnicos — el cliente ya
 * tiene ese dataset empaquetado localmente, sección "Decisiones técnicas"
 * de CLAUDE.md) y con los `Set<number>` de `pools` convertidos a `number[]`
 * (no son serializables por `JSON.stringify` tal cual). El resto de los
 * campos viaja completo: son chicos (hasta 12 cartas por jugador, 40
 * celdas) y no vale la pena resolverlos a ids todavía.
 */
export type EstadoRed = Omit<GameState, 'catalogo' | 'pools'> & {
  pools: {
    jugadoresExtraidos: number[];
    tecnicosExtraidos: number[];
  };
  /**
   * Copia de `catalogo.clubes` (207 objetos chicos, sin dato sensible ni
   * privado) — a diferencia del resto de `catalogo`, que se omite por su
   * tamaño (~4200 jugadores/técnicos ya empaquetados en el cliente), acá no
   * hay motivo para no mandarlo completo: el cliente no tiene ningún otro
   * mecanismo de carga de catálogo (ver CLAUDE.md, sin loader propio).
   */
  clubesDisponibles: Club[];
};

/**
 * El HUD de la fase 4 solo necesita los últimos 3 eventos — el motor
 * acumula el historial completo internamente (útil para tests), pero el
 * wire se recorta acá para no hacer crecer `estadoRedJson` sin techo con la
 * duración de la partida (ver "Pendiente de vigilar" en CLAUDE.md, Fase 2).
 */
const N_EVENTOS_RED = 3;

/**
 * Marcador de "slot ocupado" para la vista redactada — un `ReferenciaEntrada`
 * sintáctico pero sin id real (ningún jugador/técnico del dataset usa id
 * negativo), nunca resuelve a una carta real. Necesario en vez de vaciar
 * `asignaciones` a un objeto constante `{}`: `estadoRedJson` es un único
 * campo (`string`) sincronizado por Colyseus, y el setter que genera
 * `@colyseus/schema` no marca el campo como cambiado si el nuevo valor es
 * idéntico al anterior — con `{}` constante, dos `asignarSlotArmado`
 * seguidos producen el mismo JSON completo (nada más cambia durante el
 * armado) y el patch nunca sale, dejando al cliente sin ver la
 * confirmación de su propia acción. Usar un marcador que sí varía según
 * qué slots están ocupados evita ese bloqueo sin revelar qué carta hay en
 * cada uno.
 */
const MARCADOR_OCUPADO: ReferenciaEntrada = { tipo: 'tecnico', tecnicoId: -1 };

/**
 * Sección 7: `EstadoArmado.asignaciones` es la formación en construcción de
 * cada jugador — privada mientras dura el armado (la captura real confirmó
 * que sin esto cualquiera ve las asignaciones de los demás). `estadoRedJson`
 * es un único campo que Colyseus manda igual a todos los clientes (ver
 * "Estrategia de sincronización de red" en CLAUDE.md), así que no hay forma
 * de mandar contenido distinto por jugador ahí — cada entrada real se
 * reemplaza acá por `MARCADOR_OCUPADO` para todos por igual (qué slots están
 * ocupados sigue siendo visible, pero nunca qué carta hay en cada uno). La
 * formación real de cada uno viaja por un mensaje aparte, dirigido solo a su
 * propio socket (`MutRoom.enviarAsignacionesPrivadasDeArmado`, mismo patrón
 * que el mensaje `'identidad'`). `listos`/`deadline` no son sensibles (no
 * revelan qué carta hay en qué slot) y quedan intactos. Al pasar a
 * `'votacion'`, `armado` ya es `null` en el propio `GameState`, así que la
 * visibilidad completa vuelve sola sin necesitar un caso especial acá —
 * `votacion.categorias[].entradas` (capturado en `armado.ts` al crear la
 * votación) siempre viajó completo por este mismo campo.
 */
function redactarArmado(armado: EstadoArmado): EstadoArmado {
  const asignaciones: EstadoArmado['asignaciones'] = {};
  for (const [jugadorId, porSlot] of Object.entries(armado.asignaciones)) {
    const redactadas: Partial<Record<SlotArmado, ReferenciaEntrada>> = {};
    for (const slot of Object.keys(porSlot) as SlotArmado[]) {
      redactadas[slot] = MARCADOR_OCUPADO;
    }
    asignaciones[jugadorId] = redactadas;
  }
  return { ...armado, asignaciones };
}

export function proyectarEstadoRed(estado: GameState): EstadoRed {
  const { catalogo, pools, eventos, armado, ...resto } = estado;
  return {
    ...resto,
    armado: armado ? redactarArmado(armado) : null,
    eventos: eventos.slice(-N_EVENTOS_RED),
    pools: {
      jugadoresExtraidos: [...pools.jugadoresExtraidos],
      tecnicosExtraidos: [...pools.tecnicosExtraidos],
    },
    clubesDisponibles: catalogo.clubes,
  };
}
