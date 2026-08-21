import { useEffect, useRef, useState } from 'react';
import type { Room } from 'colyseus.js';
import type { Accion } from '@mut/shared';
import type { EstadoSalaMut } from '../colyseus/conectar.js';
import type { EstadoRed } from '../colyseus/estadoRed.js';
import { eventosNuevos, pasosPendientesPorJugador } from '../tablero/diffEstado.js';
import { TEXTO_CARTA_PRENSA } from '../tablero/textoCartaPrensa.js';
import { TableroGrid } from './tablero/TableroGrid.js';
import { Hud } from './hud/Hud.js';
import { ModalDecisionCompra } from './modales/ModalDecisionCompra.js';
import { ModalSubasta } from './modales/ModalSubasta.js';
import { ModalEleccionPosicion } from './modales/ModalEleccionPosicion.js';
import { ModalEleccionCarta } from './modales/ModalEleccionCarta.js';
import { PlaceholderPreparacion } from './modales/PlaceholderPreparacion.js';
import { useToasts } from './toasts/ToastProvider.js';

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
  const estadoAnteriorRef = useRef<EstadoRed | null>(null);
  const { mostrarToast } = useToasts();

  useEffect(() => {
    const onEstado = (salaEstado: EstadoSalaMut): void => {
      if (!salaEstado.estadoRedJson) return;
      const nuevo = JSON.parse(salaEstado.estadoRedJson) as EstadoRed;
      const anterior = estadoAnteriorRef.current;

      setPasosPendientes(pasosPendientesPorJugador(anterior?.jugadores ?? null, nuevo.jugadores));

      const nuevosEventos = eventosNuevos(anterior?.eventos ?? [], nuevo.eventos);
      for (const evento of nuevosEventos) {
        if (evento.tipo === 'cartaPrensa') {
          const nombre =
            nuevo.jugadores.find((j) => j.id === evento.jugadorId)?.nombre ?? evento.jugadorId;
          const texto = TEXTO_CARTA_PRENSA[evento.carta] ?? `carta desconocida (${evento.carta})`;
          mostrarToast(`${nombre}: ${texto}`);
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

    return () => {
      room.onStateChange.remove(onEstado);
      offError();
    };
  }, [room, mostrarToast]);

  if (!estado) {
    return <div className="hud-estado">Cargando partida...</div>;
  }

  const enviarAccion = (accion: Accion): void => room.send('accion', accion);
  const jugadorEnTurnoId = estado.ordenAsientos[estado.turnoActualIndex];
  const esMiTurno = jugadorEnTurnoId !== undefined && jugadorEnTurnoId === miJugadorId;
  const nombreJugadorEnTurno =
    estado.jugadores.find((j) => j.id === jugadorEnTurnoId)?.nombre ?? '—';
  const nombrePorJugador = Object.fromEntries(estado.jugadores.map((j) => [j.id, j.nombre]));

  return (
    <div style={{ position: 'relative', width: 1000, height: 1000, margin: '0 auto' }}>
      <TableroGrid
        celdas={estado.celdas}
        jugadores={estado.jugadores}
        pasosPendientesPorJugador={estado.faseGlobal === 'preparacion' ? {} : pasosPendientes}
      />

      {estado.faseGlobal === 'preparacion' && <PlaceholderPreparacion />}

      {estado.faseGlobal === 'tablero' && miJugadorId && (
        <>
          <Hud
            estado={estado}
            miJugadorId={miJugadorId}
            onTirarDados={() => enviarAccion({ tipo: 'tirarDados', jugadorId: miJugadorId })}
            mensajeEstado={null}
            error={error}
          />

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
  );
}
