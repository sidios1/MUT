import { useState } from 'react';
import type { CSSProperties, DragEvent } from 'react';
import {
  MAPEO_SLOT_POSICION,
  type Accion,
  type EntradaMiClub,
  type ReferenciaEntrada,
  type SlotArmado,
  type SlotCancha,
} from '@mut/shared';
import type { EstadoRed } from '../../colyseus/estadoRed.js';
import { fotoJugadorUrl, fotoTecnicoUrl, marcoCartaUrl } from '../../tablero/rutasImagenes.js';
import { POSICION_CANCHA } from '../../tablero/formacionArmado.js';
import { ContadorArmado } from './ContadorArmado.js';

interface Props {
  estado: EstadoRed;
  miJugadorId: string;
  enviarAccion: (accion: Accion) => void;
  /**
   * Formación propia en construcción. Llega por un mensaje privado aparte
   * (`'armado:misAsignaciones'`, cableado en `PantallaTablero.tsx`) — nunca
   * de `estado.armado.asignaciones`, que el servidor manda vacío a propósito
   * (ver `proyeccion.ts`): así ningún cliente puede leer la formación de otro
   * jugador ni por devtools, porque ese dato nunca sale de su propio socket.
   */
  misAsignaciones: Partial<Record<SlotArmado, ReferenciaEntrada>>;
}

const SLOTS_CANCHA = Object.keys(POSICION_CANCHA) as SlotCancha[];

/** MIME propio para el payload de drag&drop — no es el clipboard del SO, solo viaja dentro de esta pantalla. */
const MIME_ENTRADA = 'application/x-mut-armado-entrada';

interface PayloadArrastre {
  clave: string;
  /** Slot de origen si la carta arrastrada ya estaba puesta en la cancha; `null` si viene del banco. */
  origenSlot: SlotArmado | null;
}

function claveEntrada(entrada: EntradaMiClub): string {
  return entrada.tipo === 'jugador'
    ? `jugador:${entrada.jugador.id}`
    : `tecnico:${entrada.tecnico.id}`;
}

function claveReferencia(ref: ReferenciaEntrada): string {
  return ref.tipo === 'jugador' ? `jugador:${ref.jugadorId}` : `tecnico:${ref.tecnicoId}`;
}

function compatible(entrada: EntradaMiClub, slot: SlotArmado): boolean {
  if (slot === 'TECNICO') return entrada.tipo === 'tecnico';
  return entrada.tipo === 'jugador' && entrada.posicionElegida === MAPEO_SLOT_POSICION[slot];
}

function referenciaDe(entrada: EntradaMiClub): ReferenciaEntrada {
  return entrada.tipo === 'jugador'
    ? { tipo: 'jugador', jugadorId: entrada.jugador.id }
    : { tipo: 'tecnico', tecnicoId: entrada.tecnico.id };
}

function leerPayload(e: DragEvent): PayloadArrastre | null {
  const crudo = e.dataTransfer.getData(MIME_ENTRADA);
  if (!crudo) return null;
  try {
    return JSON.parse(crudo) as PayloadArrastre;
  } catch {
    return null;
  }
}

/** Miniatura de slot — misma geometría por porcentaje que `MiniaturaSlot` de `PreparacionSobres.tsx`. */
function MiniaturaEntrada({ entrada }: { entrada: EntradaMiClub }) {
  const esTecnico = entrada.tipo === 'tecnico';
  const marco = marcoCartaUrl(entrada);
  const foto = esTecnico ? fotoTecnicoUrl(entrada.tecnico.id) : fotoJugadorUrl(entrada.jugador.id);
  return (
    <div className="armado-slot-miniatura">
      <img className="armado-slot-miniatura-marco" src={marco} alt="" />
      <img className="armado-slot-miniatura-foto" src={foto} alt="" loading="lazy" />
    </div>
  );
}

/**
 * Sección 7 — armado individual. Privacidad server-verificada: este
 * componente nunca ve la formación de otro jugador — `PantallaTablero.tsx`
 * solo le pasa la propia, recibida por un mensaje privado dirigido a este
 * socket (ver comentario de `misAsignaciones` arriba). Cancha vertical 4-3-3
 * (`POSICION_CANCHA`, estilo tablero táctico EA FC/FIFA Ultimate Team) +
 * banca de técnico aparte (no es parte de la línea de campo) + banco de
 * cartas sin asignar. Interacción principal: arrastrar y soltar con la API
 * nativa de HTML5 (sin librería nueva); clickear una carta del banco y
 * después un slot compatible sigue andando como alternativa accesible sin
 * drag, igual que clickear un slot ocupado para vaciarlo.
 */
export function PantallaArmado({ estado, miJugadorId, enviarAccion, misAsignaciones }: Props) {
  const [seleccionada, setSeleccionada] = useState<string | null>(null);
  const [arrastrandoClave, setArrastrandoClave] = useState<string | null>(null);
  const armado = estado.armado;
  if (!armado) return null;

  const miJugador = estado.jugadores.find((j) => j.id === miJugadorId);
  const miClub = miJugador?.miClub ?? [];
  const misEntradasAsignadas = new Set(Object.values(misAsignaciones).map(claveReferencia));
  const banco = miClub.filter((e) => !misEntradasAsignadas.has(claveEntrada(e)));
  const entradaPorClave = (clave: string): EntradaMiClub | undefined =>
    miClub.find((e) => claveEntrada(e) === clave);
  const entradaSeleccionada = seleccionada ? (entradaPorClave(seleccionada) ?? null) : null;
  const entradaArrastrando = arrastrandoClave ? (entradaPorClave(arrastrandoClave) ?? null) : null;
  const yaListo = armado.listos[miJugadorId] ?? false;

  const asignar = (slot: SlotArmado, entrada: ReferenciaEntrada | null): void => {
    enviarAccion({ tipo: 'asignarSlotArmado', jugadorId: miJugadorId, slot, entrada });
  };

  const onClickBanco = (entrada: EntradaMiClub): void => {
    const clave = claveEntrada(entrada);
    setSeleccionada((actual) => (actual === clave ? null : clave));
  };

  const onClickSlot = (slot: SlotArmado): void => {
    if (misAsignaciones[slot]) {
      asignar(slot, null);
      return;
    }
    if (!entradaSeleccionada || !compatible(entradaSeleccionada, slot)) return;
    asignar(slot, referenciaDe(entradaSeleccionada));
    setSeleccionada(null);
  };

  const onDragStartCarta =
    (entrada: EntradaMiClub, origenSlot: SlotArmado | null) =>
    (e: DragEvent): void => {
      const clave = claveEntrada(entrada);
      const payload: PayloadArrastre = { clave, origenSlot };
      e.dataTransfer.setData(MIME_ENTRADA, JSON.stringify(payload));
      e.dataTransfer.effectAllowed = 'move';
      setArrastrandoClave(clave);
    };

  const onDragEndCarta = (): void => setArrastrandoClave(null);

  const onDragOverDestino = (e: DragEvent): void => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const onDropSlot =
    (slot: SlotArmado) =>
    (e: DragEvent): void => {
      e.preventDefault();
      const payload = leerPayload(e);
      setArrastrandoClave(null);
      if (!payload) return;
      const entrada = entradaPorClave(payload.clave);
      if (!entrada || !compatible(entrada, slot)) return;
      // Una carta no puede ocupar dos slots (sección 7) — si venía de otro
      // slot, primero se vacía ese, después se pone en el destino. El motor
      // procesa las acciones de un mismo socket en orden, así que no hay
      // condición de carrera entre estos dos envíos.
      if (payload.origenSlot && payload.origenSlot !== slot) {
        asignar(payload.origenSlot, null);
      }
      asignar(slot, referenciaDe(entrada));
      setSeleccionada(null);
    };

  const onDropBanco = (e: DragEvent): void => {
    e.preventDefault();
    const payload = leerPayload(e);
    setArrastrandoClave(null);
    if (payload?.origenSlot) asignar(payload.origenSlot, null);
  };

  const confirmarListo = (): void => {
    enviarAccion({ tipo: 'marcarListoArmado', jugadorId: miJugadorId });
  };

  const renderSlot = (slot: SlotArmado, enCancha: boolean, estilo?: CSSProperties) => {
    const referencia = misAsignaciones[slot];
    const entrada = referencia ? entradaPorClave(claveReferencia(referencia)) : undefined;
    const seleccionable = Boolean(
      misAsignaciones[slot] ||
        (entradaSeleccionada && compatible(entradaSeleccionada, slot)) ||
        (entradaArrastrando && compatible(entradaArrastrando, slot)),
    );
    return (
      <button
        key={slot}
        type="button"
        draggable={Boolean(entrada)}
        className={`armado-slot${enCancha ? ' armado-slot--cancha' : ''}${
          entrada ? ' armado-slot--ocupado' : ''
        }${seleccionable ? ' armado-slot--seleccionable' : ''}`}
        style={estilo}
        onClick={() => onClickSlot(slot)}
        onDragStart={entrada ? onDragStartCarta(entrada, slot) : undefined}
        onDragEnd={onDragEndCarta}
        onDragOver={onDragOverDestino}
        onDrop={onDropSlot(slot)}
        title={slot}
      >
        {entrada ? (
          <MiniaturaEntrada entrada={entrada} />
        ) : (
          <span className="armado-slot-codigo">{slot}</span>
        )}
      </button>
    );
  };

  return (
    <div className="armado-panel">
      <div className="armado-encabezado">
        <h3>Armado de la formación</h3>
        <ContadorArmado deadline={armado.deadline} />
      </div>
      <p className="pista">
        Arrastrá una carta del banco a un slot compatible (o tocá la carta y después el slot). Lo
        que no uses queda en banca, sin efecto en la votación.
      </p>

      <div className="armado-cuerpo">
        <div className="armado-cancha-columna">
          <div className="armado-cancha">
            <div className="armado-cancha-circulo" aria-hidden="true" />
            <div className="armado-cancha-medio" aria-hidden="true" />
            <div className="armado-cancha-area armado-cancha-area--propia" aria-hidden="true" />
            <div className="armado-cancha-area armado-cancha-area--rival" aria-hidden="true" />
            {SLOTS_CANCHA.map((slot) => {
              const { top, left } = POSICION_CANCHA[slot];
              return renderSlot(slot, true, { top: `${top}%`, left: `${left}%` });
            })}
          </div>
          <div className="armado-tecnico">
            <span className="armado-tecnico-etiqueta">Técnico</span>
            {renderSlot('TECNICO', false)}
          </div>
        </div>

        <div className="armado-lateral">
          <h4>Jugadores</h4>
          <ul className="armado-listos-lista">
            {estado.ordenAsientos.map((jugadorId) => {
              const jugador = estado.jugadores.find((j) => j.id === jugadorId);
              if (!jugador) return null;
              const listo = armado.listos[jugadorId] ?? false;
              return (
                <li key={jugadorId} className={listo ? 'armado-listos-item--listo' : ''}>
                  <span>
                    {jugador.nombre}
                    {jugadorId === miJugadorId ? ' (vos)' : ''}
                  </span>
                  <span className="armado-listos-check">{listo ? '✓' : '…'}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="armado-banco" onDragOver={onDragOverDestino} onDrop={onDropBanco}>
        <h4>Mi Club — banco</h4>
        {banco.length === 0 ? (
          <p className="pista">No queda nada sin asignar.</p>
        ) : (
          <div className="armado-banco-cartas">
            {banco.map((entrada) => {
              const clave = claveEntrada(entrada);
              return (
                <button
                  key={clave}
                  type="button"
                  draggable
                  className={`armado-slot${clave === seleccionada ? ' armado-slot--seleccionada' : ''}`}
                  onClick={() => onClickBanco(entrada)}
                  onDragStart={onDragStartCarta(entrada, null)}
                  onDragEnd={onDragEndCarta}
                >
                  <MiniaturaEntrada entrada={entrada} />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {yaListo ? (
        <p className="pista">Ya confirmaste tu formación — esperando a los demás jugadores...</p>
      ) : (
        <button type="button" className="hud-boton" onClick={confirmarListo}>
          Listo
        </button>
      )}
    </div>
  );
}
