import type { Client } from '@colyseus/core';
import { Room } from '@colyseus/core';
import type { Accion, CatalogoDatos, ConfiguracionPartida, GameState } from '@mut/shared';
import { venceFaseArmado } from '../engine/armado.js';
import { esTurnoDe } from '../engine/bankruptcy.js';
import { crearEstadoInicial } from '../engine/preparacion.js';
import { reducirEstado } from '../engine/reducer.js';
import { crearRngSemilla, type Rng } from '../engine/rng.js';
import { consoleLogger, type RoomLogger } from './logger.js';
import { MutRoomState } from './MutRoomState.js';
import { proyectarEstadoRed } from './proyeccion.js';

export const MUT_ROOM_NAME = 'mut';

/**
 * Tipo del objeto que devuelve `this.clock.setTimeout` — derivado por
 * indexed access en vez de `import ... from '@colyseus/timer'` directo:
 * ese paquete es una dependencia transitiva de `@colyseus/core` (0.16.x),
 * no una dependencia directa de `server/package.json`, así que no es
 * resoluble como módulo propio bajo pnpm estricto. TypeScript sí lo
 * resuelve igual porque `Room.d.ts` (dentro de `@colyseus/core`) lo
 * importa desde su propio `node_modules` anidado.
 */
type TimerDelayed = ReturnType<Room<MutRoomState>['clock']['setTimeout']>;

/** Acciones atadas al turno global — ver `esTurnoDe` en engine/bankruptcy.ts. */
const ACCIONES_TURNO_GATEADAS = new Set<Accion['tipo']>([
  'elegirClub',
  'tirarDados',
  'comprarSobre',
  'declinarYSubastar',
  'elegirPosicionSobre',
  'pagarFianzaDescendido',
  'activarDobleFichaje',
  'elegirRoboJugador',
  'elegirCambioDeAgente',
  'declinarEleccionCarta',
]);

export interface OpcionesCreacion {
  catalogo: CatalogoDatos;
  configuracion: ConfiguracionPartida;
  cantidadJugadores: number;
  seed?: number;
  logger?: RoomLogger;
}

interface OpcionesJoin {
  nombre: string;
}

function esFormaValidaDeAccion(valor: unknown): valor is Accion {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    typeof (valor as { tipo?: unknown }).tipo === 'string' &&
    typeof (valor as { jugadorId?: unknown }).jugadorId === 'string'
  );
}

export class MutRoom extends Room<MutRoomState> {
  private estado: GameState | null = null;
  private rng: Rng = crearRngSemilla(Date.now());
  private logger: RoomLogger = consoleLogger;
  private catalogo!: CatalogoDatos;
  private configuracion!: ConfiguracionPartida;
  private cantidadJugadores = 0;
  private jugadoresPendientes: { sessionId: string; nombre: string }[] = [];
  private jugadorIdPorSession = new Map<string, string>();
  private timerArmado: TimerDelayed | null = null;

  onCreate(options: OpcionesCreacion): void {
    if (!options.catalogo || !options.configuracion || !options.cantidadJugadores) {
      throw new Error(
        'MutRoom requiere options.catalogo, options.configuracion y options.cantidadJugadores',
      );
    }
    this.catalogo = options.catalogo;
    this.configuracion = options.configuracion;
    this.cantidadJugadores = options.cantidadJugadores;
    this.rng = crearRngSemilla(options.seed ?? Date.now());
    this.logger = options.logger ?? consoleLogger;
    this.maxClients = this.cantidadJugadores;

    this.state = new MutRoomState();
    this.onMessage('accion', (client, mensaje: unknown) => {
      this.manejarAccion(client, mensaje);
    });

    this.logger.info('room creada', {
      roomId: this.roomId,
      cantidadJugadores: this.cantidadJugadores,
    });
  }

  onJoin(client: Client, options: OpcionesJoin): void {
    this.jugadoresPendientes.push({ sessionId: client.sessionId, nombre: options.nombre });
    this.logger.info('jugador unido', {
      roomId: this.roomId,
      sessionId: client.sessionId,
      nombre: options.nombre,
    });
    this.broadcastLobbyJugadores();

    if (this.jugadoresPendientes.length < this.cantidadJugadores) {
      return;
    }

    const nombresJugadores = this.jugadoresPendientes.map((j) => j.nombre);
    this.jugadoresPendientes.forEach((j, indice) => {
      const jugadorId = `j${indice + 1}`;
      this.jugadorIdPorSession.set(j.sessionId, jugadorId);
      // Mensaje aparte de `estadoRedJson`/`MutRoomState` (no toca el schema
      // sincronizado), simétrico a `broadcastLobbyJugadores` — le permite a
      // cada cliente saber con qué `jugadorId` armar sus `Accion` (sin esto
      // no hay forma de saber "quién soy" del lado cliente).
      const clienteDestino = this.clients.find((c) => c.sessionId === j.sessionId);
      clienteDestino?.send('identidad', { jugadorId });
    });

    this.estado = crearEstadoInicial(
      this.catalogo.jugadores,
      this.catalogo.tecnicos,
      this.catalogo.clubes,
      nombresJugadores,
      this.configuracion,
      this.rng,
    );
    this.sincronizarEstado();
    this.logger.info('partida iniciada', { roomId: this.roomId, nombresJugadores });
  }

  async onLeave(client: Client, consented: boolean): Promise<void> {
    if (consented) {
      this.logger.info('jugador salió (consentido)', {
        roomId: this.roomId,
        sessionId: client.sessionId,
      });
      this.quitarJugadorPendienteYBroadcast(client.sessionId);
      return;
    }
    try {
      await this.allowReconnection(client, 60);
      this.logger.info('jugador reconectado', { roomId: this.roomId, sessionId: client.sessionId });
      // Reenvía `identidad` (ver comentario en `onJoin`) porque el cliente
      // puede haber perdido su copia en memoria de `jugadorId` si cerró la
      // app del todo antes de reabrirla. Lectura de solo consulta sobre
      // `jugadorIdPorSession` — no se toca la Map ni la asignación inicial.
      // `undefined` cuando `onLeave` dispara para una sesión pendiente
      // (partida sin arrancar todavía): no hay nada que reenviar, no-op,
      // igual que `quitarJugadorPendienteYBroadcast` antes del arranque.
      //
      // `afterNextPatch: true` no es cosmético: en este punto `client.state`
      // ya es `RECONNECTED` (lo setea `allowReconnection` antes de
      // resolver), así que el framework NO encola el envío como sí hace
      // para el primer `onJoin` (donde `state` todavía es `JOINING`). Sin
      // esto, el mensaje sale por el socket antes de que Colyseus le mande
      // a este cliente la confirmación `JOIN_ROOM` de la reconexión, y como
      // colyseus.js recién expone el nuevo `Room` después de ese
      // `JOIN_ROOM`, el mensaje llega sin nadie escuchando y se pierde.
      const jugadorId = this.jugadorIdPorSession.get(client.sessionId);
      if (jugadorId) {
        client.send('identidad', { jugadorId }, { afterNextPatch: true });
      }
    } catch {
      this.logger.info('jugador no reconectó a tiempo, queda offline', {
        roomId: this.roomId,
        sessionId: client.sessionId,
      });
      this.quitarJugadorPendienteYBroadcast(client.sessionId);
    }
  }

  onDispose(): void {
    this.logger.info('room destruida', { roomId: this.roomId });
  }

  private manejarAccion(client: Client, mensaje: unknown): void {
    if (!this.estado) {
      client.send('error', { mensaje: 'La partida todavía no arrancó' });
      return;
    }
    if (!esFormaValidaDeAccion(mensaje)) {
      client.send('error', { mensaje: 'Acción con forma inválida' });
      return;
    }

    const jugadorIdDelCliente = this.jugadorIdPorSession.get(client.sessionId);
    if (jugadorIdDelCliente !== mensaje.jugadorId) {
      this.logger.info('acción rechazada: identidad', {
        roomId: this.roomId,
        sessionId: client.sessionId,
        accion: mensaje,
      });
      client.send('error', { mensaje: 'No podés actuar en nombre de otro jugador' });
      return;
    }

    if (ACCIONES_TURNO_GATEADAS.has(mensaje.tipo) && !esTurnoDe(this.estado, mensaje.jugadorId)) {
      this.logger.info('acción rechazada: fuera de turno', {
        roomId: this.roomId,
        sessionId: client.sessionId,
        accion: mensaje,
      });
      client.send('error', { mensaje: 'No es tu turno' });
      return;
    }

    const faseAnterior = this.estado.faseGlobal;
    const resultado = reducirEstado(this.estado, mensaje, this.rng);
    if (resultado.error) {
      this.logger.info('acción rechazada: motor', {
        roomId: this.roomId,
        sessionId: client.sessionId,
        accion: mensaje,
        error: resultado.error,
      });
      client.send('error', { mensaje: resultado.error });
      return;
    }

    this.estado = resultado.estado;
    this.sincronizarTimerArmado(faseAnterior);
    this.logger.info('acción aplicada', {
      roomId: this.roomId,
      sessionId: client.sessionId,
      accion: mensaje,
      faseGlobal: this.estado.faseGlobal,
      rondaActual: this.estado.rondaActual,
    });
    this.sincronizarEstado();
  }

  /**
   * Programa (o cancela) el timer real de los 5 minutos de armado (sección
   * 7) según la transición de fase que acaba de aplicar el reducer. Es
   * solo una conveniencia de UX — el reducer ya trae su propia red de
   * seguridad (`reducirEstado` fuerza el vencimiento igual si una acción
   * llega tarde), así que si este timer no llegara a disparar por algún
   * motivo, la partida no queda trabada.
   */
  private sincronizarTimerArmado(faseAnterior: GameState['faseGlobal']): void {
    if (!this.estado) return;
    if (faseAnterior !== 'armado' && this.estado.faseGlobal === 'armado') {
      const msRestantes = Math.max(this.estado.armado!.deadline - Date.now(), 0);
      this.timerArmado = this.clock.setTimeout(() => this.venceArmado(), msRestantes);
    } else if (faseAnterior === 'armado' && this.estado.faseGlobal !== 'armado') {
      this.timerArmado?.clear();
      this.timerArmado = null;
    }
  }

  /**
   * Única transición que no pasa por `reducirEstado`/`despachar`: es de
   * sistema (dispara el timer de la Room, no una `Accion` de un cliente),
   * así que no tiene sentido pasar por la validación de identidad/forma de
   * `manejarAccion`. Sigue el mismo patrón de clonado que el reducer — el
   * `estado` interno nunca se muta in-place fuera de un clon.
   */
  private venceArmado(): void {
    this.timerArmado = null;
    if (!this.estado || this.estado.faseGlobal !== 'armado') return; // ya transicionó por otra vía
    const clon = structuredClone(this.estado);
    venceFaseArmado(clon);
    this.estado = clon;
    this.logger.info('armado vencido por timer', { roomId: this.roomId });
    this.sincronizarEstado();
  }

  private sincronizarEstado(): void {
    if (!this.estado) return;
    this.state.estadoRedJson = JSON.stringify(proyectarEstadoRed(this.estado));
    this.enviarAsignacionesPrivadasDeArmado();
  }

  /**
   * `estadoRedJson` (arriba) llega igual a todos los clientes — un único
   * campo Schema, ver "Estrategia de sincronización de red" en CLAUDE.md —
   * así que `proyeccion.ts` vacía `armado.asignaciones` ahí a propósito. La
   * formación real en construcción de cada jugador viaja acá, un mensaje
   * dirigido solo a su propio socket (mismo patrón que `'identidad'` en
   * `onJoin`), nunca por el campo sincronizado. Se llama en cada
   * `sincronizarEstado()`; no-op fuera de la fase 'armado'.
   */
  private enviarAsignacionesPrivadasDeArmado(): void {
    if (!this.estado || this.estado.faseGlobal !== 'armado' || !this.estado.armado) return;
    const { asignaciones } = this.estado.armado;
    for (const cliente of this.clients) {
      const jugadorId = this.jugadorIdPorSession.get(cliente.sessionId);
      if (!jugadorId) continue;
      cliente.send('armado:misAsignaciones', { asignaciones: asignaciones[jugadorId] ?? {} });
    }
  }

  /**
   * Mensaje aparte de `estadoRedJson`/`MutRoomState` (no toca el schema
   * sincronizado) — le permite al cliente mostrar en vivo quién se unió
   * mientras se espera a que arranque la partida.
   */
  private broadcastLobbyJugadores(): void {
    this.broadcast(
      'lobby:jugadores',
      this.jugadoresPendientes.map(({ sessionId, nombre }) => ({ sessionId, nombre })),
    );
  }

  /**
   * Solo tiene efecto antes de que arranque la partida (`!this.estado`) —
   * una vez arrancada, `jugadoresPendientes` deja de ser relevante y esto
   * es intencionalmente un no-op (fuera de alcance: no toca
   * `jugadorIdPorSession` ni el estado de juego de un jugador offline).
   */
  private quitarJugadorPendienteYBroadcast(sessionId: string): void {
    if (this.estado) return;
    this.jugadoresPendientes = this.jugadoresPendientes.filter((j) => j.sessionId !== sessionId);
    this.broadcastLobbyJugadores();
  }
}
