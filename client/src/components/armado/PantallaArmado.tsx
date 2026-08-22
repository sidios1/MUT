import { useState } from 'react';
import {
  MAPEO_SLOT_POSICION,
  SLOTS_ARMADO,
  type Accion,
  type EntradaMiClub,
  type ReferenciaEntrada,
  type SlotArmado,
} from '@mut/shared';
import type { EstadoRed } from '../../colyseus/estadoRed.js';
import { fotoJugadorUrl, fotoTecnicoUrl, marcoCartaUrl } from '../../tablero/rutasImagenes.js';
import { ContadorArmado } from './ContadorArmado.js';

interface Props {
  estado: EstadoRed;
  miJugadorId: string;
  enviarAccion: (accion: Accion) => void;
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

function FilaFormacion({
  jugadorNombre,
  propia,
  asignaciones,
  miClub,
  slotSeleccionable,
  onClickSlot,
}: {
  jugadorNombre: string;
  propia: boolean;
  asignaciones: Partial<Record<SlotArmado, ReferenciaEntrada>>;
  miClub: EntradaMiClub[];
  slotSeleccionable?: (slot: SlotArmado) => boolean;
  onClickSlot?: (slot: SlotArmado) => void;
}) {
  return (
    <div className={`armado-fila${propia ? ' armado-fila--propia' : ''}`}>
      <span className="armado-fila-nombre">
        {jugadorNombre}
        {propia ? ' (vos)' : ''}
      </span>
      <div className="armado-slots">
        {SLOTS_ARMADO.map((slot) => {
          const referencia = asignaciones[slot];
          const entrada = referencia
            ? miClub.find((e) => claveEntrada(e) === claveReferencia(referencia))
            : undefined;
          const seleccionable = Boolean(propia && slotSeleccionable?.(slot));
          return (
            <button
              key={slot}
              type="button"
              className={`armado-slot${entrada ? ' armado-slot--ocupado' : ''}${
                seleccionable ? ' armado-slot--seleccionable' : ''
              }`}
              disabled={!propia}
              onClick={() => onClickSlot?.(slot)}
              title={slot}
            >
              {entrada ? (
                <MiniaturaEntrada entrada={entrada} />
              ) : (
                <span className="armado-slot-codigo">{slot}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Sección 7 — armado paralelo (patrón de `PreparacionSobres.tsx`: todos
 * arman a la vez, sin gate de turno). Interacción por click (sin
 * drag&drop): se selecciona una carta del banco y después se clickea un
 * slot compatible (`MAPEO_SLOT_POSICION`); clickear un slot ya ocupado lo
 * vacía (vuelve al banco, sin efecto en la votación — sección 7).
 */
export function PantallaArmado({ estado, miJugadorId, enviarAccion }: Props) {
  const [seleccionada, setSeleccionada] = useState<string | null>(null);
  const armado = estado.armado;
  if (!armado) return null;

  const miJugador = estado.jugadores.find((j) => j.id === miJugadorId);
  const misAsignaciones = armado.asignaciones[miJugadorId] ?? {};
  const misEntradasAsignadas = new Set(Object.values(misAsignaciones).map(claveReferencia));
  const banco = (miJugador?.miClub ?? []).filter((e) => !misEntradasAsignadas.has(claveEntrada(e)));
  const entradaSeleccionada = banco.find((e) => claveEntrada(e) === seleccionada) ?? null;
  const yaListo = armado.listos[miJugadorId] ?? false;

  const onClickBanco = (entrada: EntradaMiClub): void => {
    const clave = claveEntrada(entrada);
    setSeleccionada((actual) => (actual === clave ? null : clave));
  };

  const onClickSlot = (slot: SlotArmado): void => {
    if (misAsignaciones[slot]) {
      enviarAccion({ tipo: 'asignarSlotArmado', jugadorId: miJugadorId, slot, entrada: null });
      return;
    }
    if (!entradaSeleccionada || !compatible(entradaSeleccionada, slot)) return;
    enviarAccion({
      tipo: 'asignarSlotArmado',
      jugadorId: miJugadorId,
      slot,
      entrada: referenciaDe(entradaSeleccionada),
    });
    setSeleccionada(null);
  };

  const confirmarListo = (): void => {
    enviarAccion({ tipo: 'marcarListoArmado', jugadorId: miJugadorId });
  };

  return (
    <div className="armado-panel">
      <div className="armado-encabezado">
        <h3>Armado de la formación</h3>
        <ContadorArmado deadline={armado.deadline} />
      </div>
      <p className="pista">
        Elegí una carta del banco y después tocá un slot compatible. Lo que no uses queda en banca,
        sin efecto en la votación.
      </p>

      <div className="armado-jugadores">
        {estado.ordenAsientos.map((jugadorId) => {
          const jugador = estado.jugadores.find((j) => j.id === jugadorId);
          if (!jugador) return null;
          const propia = jugadorId === miJugadorId;
          return (
            <FilaFormacion
              key={jugadorId}
              jugadorNombre={jugador.nombre}
              propia={propia}
              asignaciones={armado.asignaciones[jugadorId] ?? {}}
              miClub={jugador.miClub}
              slotSeleccionable={(slot) =>
                Boolean(misAsignaciones[slot]) ||
                (entradaSeleccionada !== null && compatible(entradaSeleccionada, slot))
              }
              onClickSlot={propia ? onClickSlot : undefined}
            />
          );
        })}
      </div>

      <div className="armado-banco">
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
                  className={`armado-slot${clave === seleccionada ? ' armado-slot--seleccionada' : ''}`}
                  onClick={() => onClickBanco(entrada)}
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
