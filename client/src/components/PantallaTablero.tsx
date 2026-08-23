import { useEffect, useRef, useState } from 'react';
import type { Room } from 'colyseus.js';
import type { Accion, EntradaMiClub, ReferenciaEntrada, SlotArmado } from '@mut/shared';
import { LIGAS_PRINCIPALES } from '@mut/shared';
import type { EstadoSalaMut } from '../colyseus/conectar.js';
import type { EstadoRed } from '../colyseus/estadoRed.js';
import {
  eventosNuevos,
  pasosPendientesPorJugador,
  revelacionesNuevasPorJugador,
} from '../tablero/diffEstado.js';
import { TEXTO_CARTA_PRENSA } from '../tablero/textoCartaPrensa.js';
import { TableroGrid } from './tablero/TableroGrid.js';
import { HudSuperior, HudLateral } from './hud/Hud.js';
import { ModalDecisionCompra } from './modales/ModalDecisionCompra.js';
import { ModalSubasta } from './modales/ModalSubasta.js';
import { ModalEleccionPosicion } from './modales/ModalEleccionPosicion.js';
import { ModalEleccionCarta } from './modales/ModalEleccionCarta.js';
import { PreparacionSobres } from './modales/PreparacionSobres.js';
import { RevelacionesActivas } from './sobres/RevelacionesActivas.js';
import { useToasts } from './toasts/ToastProvider.js';
import { PantallaArmado } from './armado/PantallaArmado.js';
import { PantallaVotacion } from './votacion/PantallaVotacion.js';
import { PantallaResultadoFinal } from './votacion/PantallaResultadoFinal.js';
import { PantallaSeleccionClub } from './seleccionClub/PantallaSeleccionClub.js';

interface Props {
  room: Room<EstadoSalaMut>;
  miJugadorId: string | null;
}

/**
 * Único componente que parsea `estadoRedJson` y despacha `Accion` — todos
 * los hijos reciben `estado`/`enviarAccion` por props, ninguno toca `room`
 * directo (ver plan de Fase 4).
 */
export function PantallaTablero({ room, miJugadorId }: Props) {
  const [estado, setEstado] = useState<EstadoRed | null>(null);
  const [pasosPendientes, setPasosPendientes] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [colasPorJugador, setColasPorJugador] = useState<Record<string, EntradaMiClub[]>>({});
  const [ultimaTirada, setUltimaTirada] = useState<{ dado1: number; dado2: number } | null>(null);
  const [misAsignacionesArmado, setMisAsignacionesArmado] = useState<
    Partial<Record<SlotArmado, ReferenciaEntrada>>
  >({});
  const estadoAnteriorRef = useRef<EstadoRed | null>(null);
  const { mostrarToast } = useToasts();

  useEffect(() => {
    const onEstado = (salaEstado: EstadoSalaMut): void => {
      if (!salaEstado.estadoRedJson) return;
      const nuevo = JSON.parse(salaEstado.estadoRedJson) as EstadoRed;
      const anterior = estadoAnteriorRef.current;

      setPasosPendientes(pasosPendientesPorJugador(anterior?.jugadores ?? null, nuevo.jugadores));

      // Los 6 sobres iniciales (fase 'preparacion') se abren en paralelo entre
      // varios jugadores a la vez — la animación de apertura (RevelacionesActivas)
      // está pensada para uno o dos sobres del tablero, no para varias
      // aperturas simultáneas de todos los conectados, así que ahí la carta
      // aparece directo en su slot (sin cola de animación). Se usa
      // `anterior.faseGlobal`, no `nuevo.faseGlobal`, porque el sobre inicial
      // #6 que cierra la preparación ya llega con `nuevo.faseGlobal:'tablero'`
      // en el mismo patch.
      if (anterior?.faseGlobal === 'tablero') {
        const revelacionesNuevas = revelacionesNuevasPorJugador(
          anterior.jugadores,
          nuevo.jugadores,
        );
        if (Object.keys(revelacionesNuevas).length > 0) {
          setColasPorJugador((colas) => {
            const siguientes = { ...colas };
            for (const [jugadorId, entradas] of Object.entries(revelacionesNuevas)) {
              siguientes[jugadorId] = [...(siguientes[jugadorId] ?? []), ...entradas];
            }
            return siguientes;
          });
        }
      }

      const nuevosEventos = eventosNuevos(anterior?.eventos ?? [], nuevo.eventos);
      for (const evento of nuevosEventos) {
        if (evento.tipo === 'cartaPrensa') {
          const nombre =
            nuevo.jugadores.find((j) => j.id === evento.jugadorId)?.nombre ?? evento.jugadorId;
          const texto = TEXTO_CARTA_PRENSA[evento.carta] ?? `carta desconocida (${evento.carta})`;
          mostrarToast(`${nombre}: ${texto}`);
        }
        if (evento.tipo === 'tirada') {
          setUltimaTirada({ dado1: evento.dado1, dado2: evento.dado2 });
        }
      }

      estadoAnteriorRef.current = nuevo;
      setEstado(nuevo);
    };
    // `room.onStateChange` solo dispara ante CAMBIOS futuros, no reproduce
    // el estado ya presente — como este componente puede montarse después
    // de que `App.tsx` ya haya consumido el primer cambio (al pasar de
    // Lobby a esta pantalla), hay que procesar `room.state` una vez de
    // entrada además de suscribirse.
    onEstado(room.state);
    room.onStateChange(onEstado);

    const offError = room.onMessage<{ mensaje: string }>('error', ({ mensaje }) => {
      setError(mensaje);
      setTimeout(() => setError(null), 4000);
    }) as () => void;

    // Sección 7: la formación propia en construcción durante 'armado' no
    // viaja por `estadoRedJson` (proyeccion.ts la vacía a propósito, ver
    // comentario ahí) — llega por este mensaje aparte, dirigido solo a este
    // socket (mismo patrón que 'identidad' en App.tsx).
    const offAsignaciones = room.onMessage<{
      asignaciones: Partial<Record<SlotArmado, ReferenciaEntrada>>;
    }>('armado:misAsignaciones', ({ asignaciones }) => {
      setMisAsignacionesArmado(asignaciones);
    }) as () => void;

    return () => {
      room.onStateChange.remove(onEstado);
      offError();
      offAsignaciones();
    };
  }, [room, mostrarToast]);

  if (!estado) {
    return <div className="hud-estado">Cargando partida...</div>;
  }

  const enviarAccion = (accion: Accion): void => room.send('accion', accion);

  // Sección 8 gap #1: selección de club, secuencial y previa a 'preparacion'
  // — pantalla propia, mismo criterio que armado/votación más abajo.
  if (estado.faseGlobal === 'seleccionClub' && miJugadorId) {
    return (
      <div className="pantalla-tablero-cuerpo pantalla-tablero-cuerpo--centrado">
        <PantallaSeleccionClub
          estado={estado}
          miJugadorId={miJugadorId}
          enviarAccion={enviarAccion}
        />
      </div>
    );
  }

  // Sección 7: armado + votación son pantallas propias, no un overlay sobre
  // el tablero (a diferencia de 'preparacion', que sí lo muestra debajo en
  // modo solo-lectura) — no hay ficha/turno que mostrar en estas fases.
  if (estado.faseGlobal === 'armado' && miJugadorId) {
    return (
      <div className="pantalla-tablero-cuerpo pantalla-tablero-cuerpo--centrado">
        <PantallaArmado
          estado={estado}
          miJugadorId={miJugadorId}
          enviarAccion={enviarAccion}
          misAsignaciones={misAsignacionesArmado}
        />
      </div>
    );
  }
  if (estado.faseGlobal === 'votacion' && miJugadorId) {
    return (
      <div className="pantalla-tablero-cuerpo pantalla-tablero-cuerpo--centrado">
        <PantallaVotacion estado={estado} miJugadorId={miJugadorId} enviarAccion={enviarAccion} />
      </div>
    );
  }
  if (estado.faseGlobal === 'finalizado') {
    return (
      <div className="pantalla-tablero-cuerpo pantalla-tablero-cuerpo--centrado">
        <PantallaResultadoFinal estado={estado} />
      </div>
    );
  }

  const jugadorEnTurnoId = estado.ordenAsientos[estado.turnoActualIndex];
  const esMiTurno = jugadorEnTurnoId !== undefined && jugadorEnTurnoId === miJugadorId;
  const nombreJugadorEnTurno =
    estado.jugadores.find((j) => j.id === jugadorEnTurnoId)?.nombre ?? '—';
  const nombrePorJugador = Object.fromEntries(estado.jugadores.map((j) => [j.id, j.nombre]));
  const bloqueadoPorRevelacion = Boolean(
    miJugadorId && (colasPorJugador[miJugadorId]?.length ?? 0) > 0,
  );

  const onTerminadaRevelacion = (jugadorId: string): void => {
    setColasPorJugador((colas) => ({ ...colas, [jugadorId]: (colas[jugadorId] ?? []).slice(1) }));
  };

  return (
    <div className="pantalla-tablero-cuerpo">
      {estado.faseGlobal === 'tablero' && miJugadorId && (
        <HudSuperior
          estado={estado}
          miJugadorId={miJugadorId}
          onTirarDados={() => enviarAccion({ tipo: 'tirarDados', jugadorId: miJugadorId })}
          ultimaTirada={ultimaTirada}
        />
      )}

      {/* 1020 = los 1000px de .tablero-grid + el marco de .tablero-marco
          (9px padding + 1px border por lado, ver estilos-tablero.css) —
          si este wrapper se queda en 1000, el marco desborda su propia
          caja y ese desborde termina forzando un scroll interno en #root
          (ver estilos-hud.css). Es la columna central y la referencia de
          alto de toda la pantalla: ninguna otra columna debe superarla. */}
      <div style={{ position: 'relative', width: 1020, height: 1020 }}>
        <TableroGrid
          celdas={estado.celdas}
          jugadores={estado.jugadores}
          pasosPendientesPorJugador={estado.faseGlobal === 'preparacion' ? {} : pasosPendientes}
        />

        {/* Depende de que App.tsx nunca desmonte <Tablero> al pasar de
            'preparacion' a 'tablero' (solo monta una vez que estadoJuego no es
            null) — por eso colasPorJugador y este carril sobreviven intactos
            la transición de fase, incondicional a faseGlobal. */}
        <RevelacionesActivas
          colasPorJugador={colasPorJugador}
          nombrePorJugador={nombrePorJugador}
          miJugadorId={miJugadorId}
          ligasPrincipales={LIGAS_PRINCIPALES}
          onTerminada={onTerminadaRevelacion}
        />

        {estado.faseGlobal === 'preparacion' && miJugadorId && (
          <PreparacionSobres
            estado={estado}
            miJugadorId={miJugadorId}
            enviarAccion={enviarAccion}
            bloqueado={bloqueadoPorRevelacion}
          />
        )}

        {estado.faseGlobal === 'tablero' && miJugadorId && (
          <>
            {estado.faseTurno.tipo === 'esperandoDecisionCompra' && (
              <ModalDecisionCompra
                celdaIndex={estado.faseTurno.celdaIndex}
                esMiTurno={esMiTurno}
                jugadorId={miJugadorId}
                nombreJugadorEnTurno={nombreJugadorEnTurno}
                enviarAccion={enviarAccion}
              />
            )}

            {estado.faseTurno.tipo === 'subastaEnCurso' && estado.faseSubasta && (
              <ModalSubasta
                subasta={estado.faseSubasta}
                nombrePorJugador={nombrePorJugador}
                miJugadorId={miJugadorId}
                enviarAccion={enviarAccion}
              />
            )}

            {estado.faseTurno.tipo === 'esperandoEleccionPosicion' && (
              <ModalEleccionPosicion
                esMiTurno={esMiTurno}
                jugadorId={miJugadorId}
                sobresPendientes={estado.faseTurno.sobresPendientes}
                enviarAccion={enviarAccion}
                bloqueado={bloqueadoPorRevelacion}
              />
            )}

            {estado.faseTurno.tipo === 'esperandoEleccionCarta' && (
              <ModalEleccionCarta
                carta={estado.faseTurno.carta}
                esMiTurno={esMiTurno}
                jugadorId={miJugadorId}
                jugadores={estado.jugadores}
                enviarAccion={enviarAccion}
              />
            )}
          </>
        )}
      </div>

      {estado.faseGlobal === 'tablero' && miJugadorId && (
        <HudLateral
          estado={estado}
          mensajeEstado={null}
          error={error}
          miJugadorId={miJugadorId}
          enviarAccion={enviarAccion}
        />
      )}
    </div>
  );
}
