import type { Accion, CategoriaVotacion, EntradaMiClub, ReferenciaEntrada } from '@mut/shared';
import type { EstadoRed } from '../../colyseus/estadoRed.js';
import { fotoJugadorUrl, fotoTecnicoUrl, marcoCartaUrl } from '../../tablero/rutasImagenes.js';

interface Props {
  estado: EstadoRed;
  miJugadorId: string;
  enviarAccion: (accion: Accion) => void;
}

function buscarEntrada(miClub: EntradaMiClub[], ref: ReferenciaEntrada): EntradaMiClub | undefined {
  return miClub.find((e) =>
    ref.tipo === 'jugador'
      ? e.tipo === 'jugador' && e.jugador.id === ref.jugadorId
      : e.tipo === 'tecnico' && e.tecnico.id === ref.tecnicoId,
  );
}

/** Mismo criterio que `categoriaResuelta` de `server/src/engine/votacion.ts` (no exportado desde ahí) — duplicado a propósito, es derivación de presentación, no lógica de negocio. */
function categoriaResuelta(categoria: CategoriaVotacion): boolean {
  return categoria.ganadorId !== null || categoria.candidatos.length === 0;
}

/**
 * Miniatura por porcentaje (no `Carta`: su geometría de 256×358px fijos vía
 * `transform:scale()` reserva ese layout box completo dentro de una fila
 * flex — mismo motivo documentado en `MiniaturaSlot` de
 * `PreparacionSobres.tsx`).
 */
function MiniaturaEntrada({ entrada }: { entrada: EntradaMiClub }) {
  const esTecnico = entrada.tipo === 'tecnico';
  const marco = marcoCartaUrl(entrada);
  const foto = esTecnico ? fotoTecnicoUrl(entrada.tecnico.id) : fotoJugadorUrl(entrada.jugador.id);
  return (
    <div className="votacion-candidato-miniatura">
      <img className="votacion-candidato-miniatura-marco" src={marco} alt="" />
      <img className="votacion-candidato-miniatura-foto" src={foto} alt="" loading="lazy" />
    </div>
  );
}

/** Quién ya emitió su voto en la ronda visible — mismo patrón visual que `armado-listos-lista` (`PantallaArmado.tsx`), reusado tal cual. */
function ListaVotantes({ estado, votantes }: { estado: EstadoRed; votantes: Set<string> }) {
  return (
    <ul className="armado-listos-lista">
      {estado.ordenAsientos.map((jugadorId) => {
        const jugador = estado.jugadores.find((j) => j.id === jugadorId);
        if (!jugador) return null;
        const voto = votantes.has(jugadorId);
        return (
          <li key={jugadorId} className={voto ? 'armado-listos-item--listo' : ''}>
            <span>{jugador.nombre}</span>
            <span className="armado-listos-check">{voto ? '✓' : '…'}</span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Ronda visible: una sola categoría (no resuelta) a la vez. El avance a la
 * siguiente es 100% derivado del estado — no hay índice local: se muestra
 * la primera categoría de `votacion.categorias` que no está resuelta, y una
 * categoría se resuelve del lado del servidor (`votacion.ts`,
 * `resolverCategoriaSiCorresponde`) recién cuando todos los `ordenAsientos`
 * votaron, mismo criterio de avance que usan `preparacion`/`armado` para
 * cerrar su propia fase. Un empate no avanza la ronda: el servidor angosta
 * `candidatos` y resetea `votos` sobre la misma categoría, así que sigue
 * siendo "la actual" hasta que se resuelva de verdad.
 */
function RondaCategoria({
  estado,
  categoria,
  numero,
  total,
  miJugadorId,
  enviarAccion,
}: {
  estado: EstadoRed;
  categoria: CategoriaVotacion;
  numero: number;
  total: number;
  miJugadorId: string;
  enviarAccion: (accion: Accion) => void;
}) {
  const yaVote = categoria.votos[miJugadorId] !== undefined;
  const votantes = new Set(Object.keys(categoria.votos));

  return (
    <div className="votacion-ronda">
      <p className="votacion-ronda-progreso">
        Categoría {numero} de {total}
      </p>
      <h4 className="votacion-categoria-titulo">{categoria.slot}</h4>
      <div className="votacion-ronda-cuerpo">
        <div className="votacion-candidatos">
          {categoria.candidatos.map((candidatoId) => {
            const jugadorCandidato = estado.jugadores.find((j) => j.id === candidatoId);
            const referencia = categoria.entradas[candidatoId];
            const entrada =
              jugadorCandidato && referencia
                ? buscarEntrada(jugadorCandidato.miClub, referencia)
                : undefined;
            const votos = Object.values(categoria.votos).filter((v) => v === candidatoId).length;
            return (
              <div key={candidatoId} className="votacion-candidato">
                {entrada && <MiniaturaEntrada entrada={entrada} />}
                <span className="votacion-candidato-nombre">
                  {jugadorCandidato?.nombre ?? candidatoId}
                </span>
                <span className="votacion-candidato-votos">
                  {votos} voto{votos === 1 ? '' : 's'}
                </span>
                <button
                  type="button"
                  className="hud-boton-secundario"
                  disabled={yaVote}
                  onClick={() =>
                    enviarAccion({
                      tipo: 'votarCategoria',
                      jugadorId: miJugadorId,
                      slot: categoria.slot,
                      candidatoId,
                    })
                  }
                >
                  Votar
                </button>
              </div>
            );
          })}
        </div>
        <div className="armado-lateral">
          <h4>Votaron</h4>
          <ListaVotantes estado={estado} votantes={votantes} />
        </div>
      </div>
      {yaVote && <p className="pista">Ya votaste esta categoría — esperando a los demás...</p>}
    </div>
  );
}

function BloqueDesempate({
  estado,
  empatados,
  votos,
  miJugadorId,
  enviarAccion,
}: {
  estado: EstadoRed;
  empatados: string[];
  votos: Record<string, string>;
  miJugadorId: string;
  enviarAccion: (accion: Accion) => void;
}) {
  const yaVote = votos[miJugadorId] !== undefined;
  const votantes = new Set(Object.keys(votos));
  return (
    <div className="votacion-ronda votacion-ronda--desempate">
      <p className="votacion-ronda-progreso">Ronda extra</p>
      <h3>Desempate final</h3>
      <p className="pista">Empate en categorías ganadas — se vota solo entre los empatados.</p>
      <div className="votacion-ronda-cuerpo">
        <div className="votacion-candidatos">
          {empatados.map((candidatoId) => {
            const jugador = estado.jugadores.find((j) => j.id === candidatoId);
            const cantidad = Object.values(votos).filter((v) => v === candidatoId).length;
            return (
              <div key={candidatoId} className="votacion-candidato">
                <span className="votacion-candidato-nombre">{jugador?.nombre ?? candidatoId}</span>
                <span className="votacion-candidato-votos">
                  {cantidad} voto{cantidad === 1 ? '' : 's'}
                </span>
                <button
                  type="button"
                  className="hud-boton-secundario"
                  disabled={yaVote}
                  onClick={() =>
                    enviarAccion({
                      tipo: 'votarDesempateFinal',
                      jugadorId: miJugadorId,
                      candidatoId,
                    })
                  }
                >
                  Votar
                </button>
              </div>
            );
          })}
        </div>
        <div className="armado-lateral">
          <h4>Votaron</h4>
          <ListaVotantes estado={estado} votantes={votantes} />
        </div>
      </div>
      {yaVote && <p className="pista">Ya votaste el desempate — esperando a los demás...</p>}
    </div>
  );
}

/**
 * Sección 7 — votación: 12 categorías, todos contra todos, voto libre,
 * autovoto permitido. Presentación en rondas secuenciales (una categoría
 * visible a la vez, en el orden textual del reglamento — el mismo de
 * `SLOTS_ARMADO`: POR-LD-DFC-DFC-LI-MC-MCO-MC-ED-DC-EI-TÉCNICO): la "ronda
 * actual" es simplemente la primera categoría de `votacion.categorias` que
 * no está resuelta, sin ningún índice ni mecanismo de avance propio del
 * cliente. Los slots sin candidatos ya llegan resueltos (0 candidatos) y se
 * saltan solos por esa misma búsqueda. Si las 12 quedan resueltas y hay
 * empate en categorías ganadas, `votacion.desempateFinal` se muestra como
 * una ronda más de la misma secuencia (no como bloque aparte); cuando se
 * resuelve, el servidor pasa `faseGlobal` a `'finalizado'` y
 * `PantallaTablero.tsx` deja de montar este componente.
 */
export function PantallaVotacion({ estado, miJugadorId, enviarAccion }: Props) {
  const votacion = estado.votacion;
  if (!votacion) return null;

  const conteo: Record<string, number> = {};
  for (const categoria of votacion.categorias) {
    if (categoria.ganadorId) conteo[categoria.ganadorId] = (conteo[categoria.ganadorId] ?? 0) + 1;
  }

  const indiceActual = votacion.categorias.findIndex((c) => !categoriaResuelta(c));
  const categoriaActual = indiceActual === -1 ? null : (votacion.categorias[indiceActual] ?? null);
  const desempateActivo = categoriaActual === null ? votacion.desempateFinal : null;

  return (
    <div className="votacion-panel">
      <h3>Votación final</h3>
      <div className="votacion-marcador">
        {estado.ordenAsientos.map((id) => {
          const jugador = estado.jugadores.find((j) => j.id === id);
          return (
            <span key={id} className="votacion-marcador-item">
              {jugador?.nombre ?? id}: {conteo[id] ?? 0}
            </span>
          );
        })}
      </div>

      <div className="votacion-progreso">
        {votacion.categorias.map((categoria, i) => {
          const jugadorGanador = estado.jugadores.find((j) => j.id === categoria.ganadorId);
          const vacia = categoria.candidatos.length === 0;
          const resuelta = categoriaResuelta(categoria);
          const modificador = resuelta
            ? vacia
              ? ' votacion-progreso-item--vacia'
              : ' votacion-progreso-item--resuelta'
            : i === indiceActual
              ? ' votacion-progreso-item--actual'
              : '';
          return (
            <span
              key={categoria.slot}
              className={`votacion-progreso-item${modificador}`}
              title={
                vacia
                  ? 'Sin categoría'
                  : resuelta
                    ? `Ganó: ${jugadorGanador?.nombre ?? ''}`
                    : undefined
              }
            >
              {categoria.slot}
            </span>
          );
        })}
        {votacion.desempateFinal && (
          <span
            className={`votacion-progreso-item${desempateActivo ? ' votacion-progreso-item--actual' : ''}`}
          >
            Desempate
          </span>
        )}
      </div>

      {categoriaActual && (
        <RondaCategoria
          estado={estado}
          categoria={categoriaActual}
          numero={indiceActual + 1}
          total={votacion.categorias.length}
          miJugadorId={miJugadorId}
          enviarAccion={enviarAccion}
        />
      )}

      {desempateActivo && (
        <BloqueDesempate
          estado={estado}
          empatados={desempateActivo.empatados}
          votos={desempateActivo.votos}
          miJugadorId={miJugadorId}
          enviarAccion={enviarAccion}
        />
      )}
    </div>
  );
}
