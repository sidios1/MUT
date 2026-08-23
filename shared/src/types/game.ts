import type { Club } from './club.js';
import type { Jugador } from './jugador.js';
import type { Tecnico } from './tecnico.js';

/** Las 9 posiciones que usa la formación 4-3-3 (sección 3 del reglamento). */
export const FORMACION_POSICIONES = [
  'GK',
  'RB',
  'CB',
  'LB',
  'CM',
  'CAM',
  'RW',
  'ST',
  'LW',
] as const;
export type PosicionFormacion = (typeof FORMACION_POSICIONES)[number];

/**
 * Los 12 slots de la formación fija 4-3-3 de la sección 7, en el orden
 * textual del reglamento (POR-LD-DFC-DFC-LI-MC-MCO-MC-ED-DC-EI + técnico).
 * DFC1/DFC2 y MC1/MC2 distinguen los dos slots repetidos por su posición
 * en esa lista (DFC1/MC1 son los que aparecen primero).
 */
export const SLOTS_ARMADO = [
  'POR',
  'LD',
  'DFC1',
  'DFC2',
  'LI',
  'MC1',
  'MCO',
  'MC2',
  'ED',
  'DC',
  'EI',
  'TECNICO',
] as const;
export type SlotArmado = (typeof SLOTS_ARMADO)[number];
export type SlotCancha = Exclude<SlotArmado, 'TECNICO'>;

/**
 * Mapeo slot → posición, cita textual de la sección 7: "POR→GK, LD→RB,
 * DFC→CB (ambos slots), LI→LB, MC→CM (ambos slots), MCO→CAM, ED→RW,
 * DC→ST, EI→LW". TECNICO queda afuera a propósito: no mapea a
 * `PosicionFormacion`, es su propia categoría
 * (`EntradaMiClub.tipo === 'tecnico'`).
 */
export const MAPEO_SLOT_POSICION: Record<SlotCancha, PosicionFormacion> = {
  POR: 'GK',
  LD: 'RB',
  DFC1: 'CB',
  DFC2: 'CB',
  LI: 'LB',
  MC1: 'CM',
  MCO: 'CAM',
  MC2: 'CM',
  ED: 'RW',
  DC: 'ST',
  EI: 'LW',
};

/**
 * ligaId reales de las 8 ligas principales + Icons, verificados contra
 * datos/jugadores_monopoly.json (no son un invento — join siempre por id,
 * nunca por el string `liga`, que difiere entre datasets).
 */
export const LIGA_ID = {
  MLS: 39,
  ARABIA_SAUDITA: 350,
  LIGA_PORTUGAL: 308,
  LIGUE_1: 16,
  BUNDESLIGA: 19,
  SERIE_A: 31,
  LA_LIGA: 53,
  PREMIER_LEAGUE: 13,
  ICONS: 2118,
} as const;

/** Las 8 ligas principales del tablero, en orden de más barata a más cara. */
export const LIGAS_PRINCIPALES = [
  LIGA_ID.MLS,
  LIGA_ID.ARABIA_SAUDITA,
  LIGA_ID.LIGA_PORTUGAL,
  LIGA_ID.LIGUE_1,
  LIGA_ID.BUNDESLIGA,
  LIGA_ID.SERIE_A,
  LIGA_ID.LA_LIGA,
  LIGA_ID.PREMIER_LEAGUE,
] as const;

export type TipoCelda =
  | 'go'
  | 'carcelVisita'
  | 'palcoDelClub'
  | 'irADescendido'
  | 'liga'
  | 'restoDelMundo'
  | 'tecnicos'
  | 'impuesto'
  | 'prensaDeportiva'
  | 'pausaDeHidratacion';

export interface CeldaConfig {
  indice: number; // 0-39
  tipo: TipoCelda;
  ligaId?: number; // solo tipo === 'liga'
  precio?: number; // liga/restoDelMundo/tecnicos/impuesto
  esMasCaraDeLiga?: boolean; // solo tipo === 'liga', precomputado
}

export type PoolOrigen = { tipo: 'liga'; ligaId: number } | { tipo: 'restoDelMundo' };

/** Entrada del inventario "Mi Club" — sin distinción titular/banca (sección 3). */
export type EntradaMiClub =
  | { tipo: 'jugador'; jugador: Jugador; origen: PoolOrigen; posicionElegida: PosicionFormacion }
  | { tipo: 'tecnico'; tecnico: Tecnico };

export interface JugadorEnPartida {
  id: string;
  nombre: string;
  presupuesto: number;
  posicionTablero: number; // 0-39
  miClub: EntradaMiClub[];
  /** Id de `Club` elegido en `faseGlobal === 'seleccionClub'` (sección 8 gap #1) — null hasta que le toque el turno. */
  clubTokenId: number | null;
  quebrado: boolean;
  enDescendido: boolean;
  intentosDescendidoUsados: number; // 0..3, válido solo si enDescendido
  saltarProximoTurno: boolean; // carta "Escándalo de vestuario"
  descuentoProximaCompra: boolean; // carta "Fichaje bomba"
  /**
   * true una vez que este jugador, individualmente, completó su primera
   * vuelta al tablero (pasó o cayó en GO al menos una vez) — sección 1.
   * Gatea únicamente la compra de sobres (`resolverEfectoDeCelda` en
   * `turnos.ts`); no afecta impuestos, Prensa Deportiva, ni `rondaActual`/
   * `totalRondas` (que son un concepto distinto, de fin de partida).
   */
  primeraVueltaCompletada: boolean;
}

/**
 * Qué carta específica se compró — necesario para saber cuál transferir del
 * `miClub` del vendedor al forzador cuando se ejecuta una renegociación
 * forzada. `null` mientras la compra está en curso (p.ej. comprada pero
 * todavía sin posición elegida) — en ese estado la ventana no es forzable
 * todavía.
 */
export type ReferenciaEntrada =
  { tipo: 'jugador'; jugadorId: number } | { tipo: 'tecnico'; tecnicoId: number };

export interface VentanaRenegociacion {
  compradorId: string;
  precioUltimoPagado: number;
  entrada: ReferenciaEntrada | null;
}

/**
 * Intercambio libre entre jugadores (sección 3: "libre en cualquier
 * momento, dinero y/o jugadores"). `ofreceDinero`/`ofreceEntradas` van de
 * `deId` hacia `paraId`; `pideDinero`/`pideEntradas` van de `paraId` hacia
 * `deId` — ambos montos siempre `>= 0`. Vive en `GameState.intercambios`
 * como un array (no un singleton como `armado`/`votacion`) porque puede
 * haber varias propuestas pendientes en simultáneo, entre cualquier par de
 * jugadores, sin depender de `faseGlobal === 'tablero'` ni del turno.
 */
export interface PropuestaIntercambio {
  id: string;
  deId: string;
  paraId: string;
  ofreceDinero: number;
  ofreceEntradas: ReferenciaEntrada[];
  pideDinero: number;
  pideEntradas: ReferenciaEntrada[];
}

/**
 * Sección 7 — fase de armado: 5 minutos (configurables,
 * `ConfiguracionPartida.minutosArmado`) para que cada jugador arme su
 * formación desde su propio `miClub`. `asignaciones` es por jugadorId →
 * por slot → qué carta de SU `miClub` está puesta ahí (slot ausente =
 * vacío, queda en banca). `listos` trackea el botón "Listo" (fin
 * anticipado si todos confirman antes del timer).
 */
export interface EstadoArmado {
  /** epoch ms absoluto — el cliente solo lo resta contra su propio reloj. */
  deadline: number;
  asignaciones: Record<string, Partial<Record<SlotArmado, ReferenciaEntrada>>>;
  listos: Record<string, boolean>;
}

/**
 * Una de las 12 categorías de votación (sección 7): "todos contra todos,
 * voto libre, autovoto permitido". `candidatos` son los jugadorId con ese
 * slot ocupado (un slot vacío "pierde automáticamente, no compite") — se
 * angosta a los empatados en cada ronda de revotación, sin límite de
 * rondas. `votos` se resetea en cada ronda nueva.
 */
export interface CategoriaVotacion {
  slot: SlotArmado;
  candidatos: string[];
  /**
   * jugadorId → qué carta de SU `miClub` tenía puesta en este slot,
   * capturado una sola vez al crear la votación (desde
   * `EstadoArmado.asignaciones`, que ya no existe en esta fase). Solo para
   * que el cliente pueda mostrar la carta real de cada candidato — la
   * votación en sí siempre es por jugadorId, nunca por carta.
   */
  entradas: Record<string, ReferenciaEntrada>;
  votos: Record<string, string>;
  ganadorId: string | null;
}

/**
 * `desempateFinal` solo existe mientras el resultado global (categorías
 * ganadas) está empatado: un runoff directo entre los empatados, mismo
 * mecanismo de angostar+resetear que una categoría, sin límite de rondas.
 */
export interface EstadoVotacion {
  /** longitud 12, en el orden de `SLOTS_ARMADO`. */
  categorias: CategoriaVotacion[];
  desempateFinal: { empatados: string[]; votos: Record<string, string> } | null;
  ganadorFinalId: string | null;
}

/**
 * Ninguna celda se posee de forma permanente (sección 3): la carta vive solo
 * en el `miClub` del comprador, la celda únicamente trackea la ventana
 * transitoria de renegociación forzada.
 */
export interface EstadoCelda {
  ventanaRenegociacion: VentanaRenegociacion | null;
}

export interface EstadoSubasta {
  celdaIndex: number;
  precioListaOriginal: number;
  jugadorQueDeclino: string;
  ofertaActual: number; // 0 = sin ofertas todavía
  jugadorConMejorOferta: string | null;
  ordenParticipantes: string[]; // orden de asientos empezando tras el decliner
  indiceTurnoActual: number;
  jugadoresPasados: string[];
  huboAlgunaOferta: boolean;
}

export type FaseTurno =
  | { tipo: 'esperandoTirada' }
  | { tipo: 'esperandoDecisionCompra'; celdaIndex: number }
  | {
      tipo: 'esperandoEleccionPosicion';
      celdaIndex: number;
      ligaId: number;
      sobresPendientes: number;
      /** true solo para una compra directa real (abrió ventana de renegociación); false para sobres gratis vía carta (Doble fichaje). */
      abreVentana: boolean;
    }
  | { tipo: 'subastaEnCurso' }
  | { tipo: 'esperandoEleccionCarta'; carta: number }; // 8, 13 o 16

/** Baraja única de 16 cartas de Prensa Deportiva (sección 4), sin reposición hasta agotarse. */
export interface EstadoMazoPrensa {
  mazo: number[];
  descarte: number[];
}

export interface ConfiguracionPartida {
  totalRondas: number;
  /**
   * Minutos de la fase de armado (sección 7: "5 minutos configurables").
   * Opcional con default 5 en el engine (`MINUTOS_ARMADO_POR_DEFECTO`,
   * `server/src/engine/armado.ts`) — mismo patrón sin UI todavía que
   * `totalRondas` (Fase 9 pendiente). Opcional en vez de obligatorio para
   * no tener que tocar los call sites existentes que ya construyen
   * `{totalRondas}` sin este campo.
   */
  minutosArmado?: number;
}

/** Motivo de pago/cobro dentro de un evento `'pago'` del log de actividad. */
export type ConceptoPago =
  'impuesto' | 'palco' | 'multaDescendido' | 'cartaPrensa' | 'pasoPorGo' | 'renegociacion';

/** Cómo entró un jugador a Descendido, dentro de un evento `'entroADescendido'`. */
export type MotivoDescendido = 'celda' | 'dobles' | 'carta';

/**
 * Log de actividad del motor — discriminado por `tipo`, con los campos
 * mínimos que necesita el HUD/toasts del cliente para renderizar sin ir a
 * buscar más contexto al resto del `GameState`. El motor acumula el
 * historial completo internamente (útil para tests); solo
 * `proyectarEstadoRed` lo recorta antes de mandarlo por red (ver
 * `server/src/rooms/proyeccion.ts`).
 *
 * `monto` en `'pago'` lleva signo: positivo = ingreso, negativo = egreso —
 * un solo variant cubre premios y castigos sin duplicar tipos. Sin `id`/
 * timestamp: el cliente detecta "evento nuevo" comparando el último
 * elemento de `eventos` entre el `GameState`/`EstadoRed` anterior y el
 * nuevo, mismo mecanismo que usa para animar la ficha por diffing de
 * `posicionTablero`.
 */
export type EventoLog =
  | { tipo: 'tirada'; jugadorId: string; dado1: number; dado2: number }
  | { tipo: 'pago'; jugadorId: string; monto: number; concepto: ConceptoPago }
  | { tipo: 'compra'; jugadorId: string; celdaIndex: number; precio: number }
  | { tipo: 'subasta'; celdaIndex: number; ganadorId: string; monto: number }
  | { tipo: 'cartaPrensa'; jugadorId: string; carta: number } // 1-16
  | { tipo: 'entroADescendido'; jugadorId: string; motivo: MotivoDescendido }
  | { tipo: 'quiebra'; jugadorId: string }
  | { tipo: 'categoriaResuelta'; slot: SlotArmado; ganadorId: string }
  | { tipo: 'resultadoFinal'; ganadorId: string }
  | {
      tipo: 'intercambio';
      deId: string;
      paraId: string;
      dineroDeId: number;
      dineroParaId: number;
      entradasDeId: number;
      entradasParaId: number;
    };

/**
 * Catálogo estático de datos (equivalente a `/datos/*.json` cargado por
 * quien arma el estado inicial) — vive dentro de `GameState` para que el
 * reducer siga siendo puro: `(GameState, Accion) → GameState` sin
 * parámetros adicionales ni closures externos.
 */
export interface CatalogoDatos {
  jugadores: Jugador[];
  tecnicos: Tecnico[];
  clubes: Club[];
}

export interface GameState {
  configuracion: ConfiguracionPartida;
  catalogo: CatalogoDatos;
  faseGlobal: 'seleccionClub' | 'preparacion' | 'tablero' | 'armado' | 'votacion' | 'finalizado';
  preparacion: { sobresAbiertosPorJugador: Record<string, number> } | null;
  /** No-null solo durante `faseGlobal === 'armado'` (sección 7). */
  armado: EstadoArmado | null;
  /**
   * No-null desde que termina el armado hasta el final de la partida —
   * deliberadamente no se limpia en `faseGlobal === 'finalizado'`, para
   * que la pantalla de resultado final pueda leer el detalle completo de
   * las 12 categorías sin depender del recorte de `eventos` en
   * `proyectarEstadoRed`.
   */
  votacion: EstadoVotacion | null;
  jugadores: JugadorEnPartida[];
  ordenAsientos: string[];
  turnoActualIndex: number;
  rondaActual: number;
  dobleConsecutivos: number;
  /**
   * true si, cuando la cadena de efectos de la tirada actual termine de
   * resolverse (`faseTurno` vuelva a 'esperandoTirada'), el turno debe
   * pasar al siguiente jugador activo en vez de dejar tirar de nuevo al
   * mismo (dobles sin llegar a 3 seguidos = false, o "pagar la fianza de
   * Descendido" que todavía permite tirar ese mismo turno = false).
   */
  pendienteAvanzarTurno: boolean;
  faseTurno: FaseTurno;
  celdas: EstadoCelda[]; // longitud 40
  faseSubasta: EstadoSubasta | null;
  pools: {
    jugadoresExtraidos: Set<number>;
    tecnicosExtraidos: Set<number>;
  };
  mazoPrensa: EstadoMazoPrensa;
  palcoDelClub: number;
  eventos: EventoLog[];
  intercambios: PropuestaIntercambio[];
  /** Contador monotónico para ids de `PropuestaIntercambio` — nunca se reusa, ni al vaciarse el array. */
  siguienteIdIntercambio: number;
}

export interface ResultadoAccion {
  estado: GameState;
  error: string | null;
}

export type Accion =
  | { tipo: 'elegirClub'; jugadorId: string; clubId: number }
  | { tipo: 'abrirSobreInicial'; jugadorId: string }
  | { tipo: 'tirarDados'; jugadorId: string }
  | { tipo: 'comprarSobre'; jugadorId: string }
  | { tipo: 'declinarYSubastar'; jugadorId: string }
  | { tipo: 'ofertarSubasta'; jugadorId: string; monto: number }
  | { tipo: 'pasarSubasta'; jugadorId: string }
  | { tipo: 'elegirPosicionSobre'; jugadorId: string; posicion: PosicionFormacion }
  | { tipo: 'forzarRenegociacion'; jugadorId: string; celdaIndex: number }
  | { tipo: 'pagarFianzaDescendido'; jugadorId: string }
  | { tipo: 'activarDobleFichaje'; jugadorId: string }
  | { tipo: 'elegirRoboJugador'; jugadorId: string; rivalId: string; jugadorObjetivoId: number }
  | { tipo: 'elegirCambioDeAgente'; jugadorId: string; jugadorObjetivoId: number }
  | { tipo: 'declinarEleccionCarta'; jugadorId: string }
  | {
      tipo: 'asignarSlotArmado';
      jugadorId: string;
      slot: SlotArmado;
      entrada: ReferenciaEntrada | null;
    }
  | { tipo: 'marcarListoArmado'; jugadorId: string }
  | { tipo: 'votarCategoria'; jugadorId: string; slot: SlotArmado; candidatoId: string }
  | { tipo: 'votarDesempateFinal'; jugadorId: string; candidatoId: string }
  | {
      tipo: 'proponerIntercambio';
      jugadorId: string;
      paraId: string;
      ofreceDinero: number;
      ofreceEntradas: ReferenciaEntrada[];
      pideDinero: number;
      pideEntradas: ReferenciaEntrada[];
    }
  | { tipo: 'aceptarIntercambio'; jugadorId: string; propuestaId: string }
  | { tipo: 'rechazarIntercambio'; jugadorId: string; propuestaId: string }
  | { tipo: 'cancelarIntercambio'; jugadorId: string; propuestaId: string };
