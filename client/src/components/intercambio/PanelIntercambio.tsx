import { useState } from 'react';
import type { Accion, EntradaMiClub, PropuestaIntercambio, ReferenciaEntrada } from '@mut/shared';
import type { EstadoRed } from '../../colyseus/estadoRed.js';
import { fotoJugadorUrl, fotoTecnicoUrl, marcoCartaUrl } from '../../tablero/rutasImagenes.js';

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

function referenciaDe(entrada: EntradaMiClub): ReferenciaEntrada {
  return entrada.tipo === 'jugador'
    ? { tipo: 'jugador', jugadorId: entrada.jugador.id }
    : { tipo: 'tecnico', tecnicoId: entrada.tecnico.id };
}

function buscarEntrada(miClub: EntradaMiClub[], ref: ReferenciaEntrada): EntradaMiClub | undefined {
  return miClub.find((e) =>
    ref.tipo === 'jugador'
      ? e.tipo === 'jugador' && e.jugador.id === ref.jugadorId
      : e.tipo === 'tecnico' && e.tecnico.id === ref.tecnicoId,
  );
}

function nombreEntrada(entrada: EntradaMiClub): string {
  return entrada.tipo === 'jugador'
    ? entrada.jugador.nombreCompleto
    : entrada.tecnico.nombreCompleto;
}

/** Miniatura chica seleccionable — mismo patrón que `MiniaturaEntrada` de `PantallaArmado.tsx`/`PantallaVotacion.tsx` (duplicado a propósito, es presentación). */
function MiniaturaSeleccionable({
  entrada,
  seleccionada,
  onClick,
}: {
  entrada: EntradaMiClub;
  seleccionada: boolean;
  onClick: () => void;
}) {
  const esTecnico = entrada.tipo === 'tecnico';
  const marco = marcoCartaUrl(entrada);
  const foto = esTecnico ? fotoTecnicoUrl(entrada.tecnico.id) : fotoJugadorUrl(entrada.jugador.id);
  return (
    <button
      type="button"
      className={`intercambio-miniatura${seleccionada ? ' intercambio-miniatura--seleccionada' : ''}`}
      title={nombreEntrada(entrada)}
      onClick={onClick}
    >
      <img className="intercambio-miniatura-marco" src={marco} alt="" />
      <img className="intercambio-miniatura-foto" src={foto} alt="" loading="lazy" />
    </button>
  );
}

function SelectorCartas({
  entradas,
  seleccionadas,
  onToggle,
}: {
  entradas: EntradaMiClub[];
  seleccionadas: Set<string>;
  onToggle: (clave: string) => void;
}) {
  if (entradas.length === 0) {
    return <p className="pista">Sin cartas.</p>;
  }
  return (
    <div className="intercambio-cartas-grid">
      {entradas.map((entrada) => {
        const clave = claveEntrada(entrada);
        return (
          <MiniaturaSeleccionable
            key={clave}
            entrada={entrada}
            seleccionada={seleccionadas.has(clave)}
            onClick={() => onToggle(clave)}
          />
        );
      })}
    </div>
  );
}

function alternar(set: Set<string>, clave: string): Set<string> {
  const copia = new Set(set);
  if (copia.has(clave)) copia.delete(clave);
  else copia.add(clave);
  return copia;
}

function FormularioPropuesta({ estado, miJugadorId, enviarAccion }: Props) {
  const [paraId, setParaId] = useState<string | null>(null);
  const [ofrecidas, setOfrecidas] = useState<Set<string>>(new Set());
  const [pedidas, setPedidas] = useState<Set<string>>(new Set());
  const [ofreceDinero, setOfreceDinero] = useState(0);
  const [pideDinero, setPideDinero] = useState(0);

  const miJugador = estado.jugadores.find((j) => j.id === miJugadorId);
  const destinatario = estado.jugadores.find((j) => j.id === paraId) ?? null;
  if (!miJugador) return null;

  const elegirDestinatario = (id: string): void => {
    setParaId(id);
    setOfrecidas(new Set());
    setPedidas(new Set());
    setOfreceDinero(0);
    setPideDinero(0);
  };

  const proponer = (): void => {
    if (!destinatario) return;
    enviarAccion({
      tipo: 'proponerIntercambio',
      jugadorId: miJugadorId,
      paraId: destinatario.id,
      ofreceDinero,
      ofreceEntradas: miJugador.miClub
        .filter((e) => ofrecidas.has(claveEntrada(e)))
        .map(referenciaDe),
      pideDinero,
      pideEntradas: destinatario.miClub
        .filter((e) => pedidas.has(claveEntrada(e)))
        .map(referenciaDe),
    });
    elegirDestinatario(destinatario.id);
  };

  return (
    <div className="intercambio-seccion">
      <h4>Proponer intercambio</h4>
      <div className="hud-selector-jugadores" role="tablist" aria-label="Elegir destinatario">
        {estado.jugadores
          .filter((j) => j.id !== miJugadorId)
          .map((jugador) => (
            <button
              key={jugador.id}
              type="button"
              role="tab"
              aria-selected={jugador.id === paraId}
              className={`jugador seleccionable${jugador.id === paraId ? ' seleccionado' : ''}`}
              onClick={() => elegirDestinatario(jugador.id)}
            >
              <span className="avatar-mini">{jugador.nombre.charAt(0).toUpperCase()}</span>
              <span className="jugador-texto">{jugador.nombre}</span>
            </button>
          ))}
      </div>

      {destinatario && (
        <>
          <div className="intercambio-dinero">
            <label>
              Le ofrecés ($)
              <input
                type="number"
                min={0}
                value={ofreceDinero}
                onChange={(e) => setOfreceDinero(Math.max(0, Number(e.target.value) || 0))}
              />
            </label>
          </div>
          <p className="pista">Cartas que ofrecés:</p>
          <SelectorCartas
            entradas={miJugador.miClub}
            seleccionadas={ofrecidas}
            onToggle={(clave) => setOfrecidas((prev) => alternar(prev, clave))}
          />

          <div className="intercambio-dinero">
            <label>
              Le pedís ($)
              <input
                type="number"
                min={0}
                value={pideDinero}
                onChange={(e) => setPideDinero(Math.max(0, Number(e.target.value) || 0))}
              />
            </label>
          </div>
          <p className="pista">Cartas que le pedís a {destinatario.nombre}:</p>
          <SelectorCartas
            entradas={destinatario.miClub}
            seleccionadas={pedidas}
            onToggle={(clave) => setPedidas((prev) => alternar(prev, clave))}
          />

          <button type="button" className="hud-boton" onClick={proponer}>
            Proponer
          </button>
        </>
      )}
    </div>
  );
}

/** Detalle de una propuesta — resuelve el nombre real de cada carta contra el `miClub` actual de cada lado. */
function DetallePropuesta({
  estado,
  propuesta,
}: {
  estado: EstadoRed;
  propuesta: PropuestaIntercambio;
}) {
  const de = estado.jugadores.find((j) => j.id === propuesta.deId);
  const para = estado.jugadores.find((j) => j.id === propuesta.paraId);
  const nombresOfrecidas = propuesta.ofreceEntradas.map((ref) => {
    const entrada = de && buscarEntrada(de.miClub, ref);
    return entrada ? nombreEntrada(entrada) : '(carta ya no disponible)';
  });
  const nombresPedidas = propuesta.pideEntradas.map((ref) => {
    const entrada = para && buscarEntrada(para.miClub, ref);
    return entrada ? nombreEntrada(entrada) : '(carta ya no disponible)';
  });

  return (
    <div className="intercambio-propuesta-detalle">
      <p>
        <strong>{de?.nombre ?? propuesta.deId}</strong> ofrece
        {propuesta.ofreceDinero > 0 && ` $${propuesta.ofreceDinero}`}
        {nombresOfrecidas.length > 0 && ` ${nombresOfrecidas.join(', ')}`}
        {propuesta.ofreceDinero === 0 && nombresOfrecidas.length === 0 && ' nada'}
      </p>
      <p>
        a cambio de
        {propuesta.pideDinero > 0 && ` $${propuesta.pideDinero}`}
        {nombresPedidas.length > 0 && ` ${nombresPedidas.join(', ')}`}
        {propuesta.pideDinero === 0 && nombresPedidas.length === 0 && ' nada'} de{' '}
        <strong>{para?.nombre ?? propuesta.paraId}</strong>
      </p>
    </div>
  );
}

function ListaPropuestas({
  titulo,
  propuestas,
  estado,
  acciones,
}: {
  titulo: string;
  propuestas: PropuestaIntercambio[];
  estado: EstadoRed;
  acciones: (propuesta: PropuestaIntercambio) => { etiqueta: string; onClick: () => void }[];
}) {
  if (propuestas.length === 0) return null;
  return (
    <div className="intercambio-seccion">
      <h4>{titulo}</h4>
      <div className="intercambio-lista">
        {propuestas.map((propuesta) => (
          <div key={propuesta.id} className="intercambio-propuesta">
            <DetallePropuesta estado={estado} propuesta={propuesta} />
            <div className="intercambio-propuesta-acciones">
              {acciones(propuesta).map(({ etiqueta, onClick }) => (
                <button
                  key={etiqueta}
                  type="button"
                  className="hud-boton-secundario"
                  onClick={onClick}
                >
                  {etiqueta}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Sección 3 / sección 8 gap #4 — intercambio libre entre jugadores en
 * cualquier momento. Vive como tab del sidebar (no un modal sobre el
 * tablero) precisamente porque no depende de `faseTurno` ni de
 * `faseGlobal === 'tablero'` — el motor lo permite en cualquier fase menos
 * `'armado'` (ver `reducer.ts`), así que la UI tampoco lo gatea por fase.
 * `estado.intercambios` viaja completo por red (sin redacción, a
 * diferencia de `armado`): el reglamento no pide secreto para intercambios.
 */
export function PanelIntercambio({ estado, miJugadorId, enviarAccion }: Props) {
  const recibidas = estado.intercambios.filter((p) => p.paraId === miJugadorId);
  const enviadas = estado.intercambios.filter((p) => p.deId === miJugadorId);

  return (
    <div className="intercambio-tab">
      <ListaPropuestas
        titulo="Propuestas recibidas"
        propuestas={recibidas}
        estado={estado}
        acciones={(propuesta) => [
          {
            etiqueta: 'Aceptar',
            onClick: () =>
              enviarAccion({
                tipo: 'aceptarIntercambio',
                jugadorId: miJugadorId,
                propuestaId: propuesta.id,
              }),
          },
          {
            etiqueta: 'Rechazar',
            onClick: () =>
              enviarAccion({
                tipo: 'rechazarIntercambio',
                jugadorId: miJugadorId,
                propuestaId: propuesta.id,
              }),
          },
        ]}
      />
      <ListaPropuestas
        titulo="Propuestas enviadas"
        propuestas={enviadas}
        estado={estado}
        acciones={(propuesta) => [
          {
            etiqueta: 'Cancelar',
            onClick: () =>
              enviarAccion({
                tipo: 'cancelarIntercambio',
                jugadorId: miJugadorId,
                propuestaId: propuesta.id,
              }),
          },
        ]}
      />
      <FormularioPropuesta estado={estado} miJugadorId={miJugadorId} enviarAccion={enviarAccion} />
    </div>
  );
}
