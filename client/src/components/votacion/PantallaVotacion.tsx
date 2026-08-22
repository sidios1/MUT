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

function FilaCategoria({
  estado,
  categoria,
  miJugadorId,
  enviarAccion,
}: {
  estado: EstadoRed;
  categoria: CategoriaVotacion;
  miJugadorId: string;
  enviarAccion: (accion: Accion) => void;
}) {
  const resuelta = categoria.ganadorId !== null || categoria.candidatos.length === 0;
  const yaVote = categoria.votos[miJugadorId] !== undefined;
  const jugadorGanador = estado.jugadores.find((j) => j.id === categoria.ganadorId);

  return (
    <div className={`votacion-categoria${resuelta ? ' votacion-categoria--resuelta' : ''}`}>
      <h4 className="votacion-categoria-titulo">{categoria.slot}</h4>
      {categoria.candidatos.length === 0 ? (
        <p className="pista">Nadie llevó carta a este slot — sin categoría.</p>
      ) : (
        <div className="votacion-candidatos">
          {categoria.candidatos.map((candidatoId) => {
            const jugadorCandidato = estado.jugadores.find((j) => j.id === candidatoId);
            const referencia = categoria.entradas[candidatoId];
            const entrada =
              jugadorCandidato && referencia
                ? buscarEntrada(jugadorCandidato.miClub, referencia)
                : undefined;
            const votos = Object.values(categoria.votos).filter((v) => v === candidatoId).length;
            const esGanador = categoria.ganadorId === candidatoId;
            return (
              <div
                key={candidatoId}
                className={`votacion-candidato${esGanador ? ' votacion-candidato--ganador' : ''}`}
              >
                {entrada && <MiniaturaEntrada entrada={entrada} />}
                <span className="votacion-candidato-nombre">
                  {jugadorCandidato?.nombre ?? candidatoId}
                </span>
                <span className="votacion-candidato-votos">
                  {votos} voto{votos === 1 ? '' : 's'}
                </span>
                {!resuelta && (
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
                )}
              </div>
            );
          })}
        </div>
      )}
      {resuelta && jugadorGanador && (
        <p className="votacion-categoria-resultado">Ganó: {jugadorGanador.nombre}</p>
      )}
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
  return (
    <div className="votacion-desempate">
      <h3>Desempate final</h3>
      <p className="pista">Empate en categorías ganadas — se vota solo entre los empatados.</p>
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
                  enviarAccion({ tipo: 'votarDesempateFinal', jugadorId: miJugadorId, candidatoId })
                }
              >
                Votar
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Sección 7 — votación: 12 categorías, todos contra todos, voto libre,
 * autovoto permitido. Empate de categoría → `categoria.candidatos` ya
 * llega angostado a los empatados (revotación, sin límite de rondas — ver
 * `server/src/engine/votacion.ts`), este componente no distingue "primera
 * ronda" de "revotación", solo pinta el conjunto activo actual.
 */
export function PantallaVotacion({ estado, miJugadorId, enviarAccion }: Props) {
  const votacion = estado.votacion;
  if (!votacion) return null;

  const conteo: Record<string, number> = {};
  for (const categoria of votacion.categorias) {
    if (categoria.ganadorId) conteo[categoria.ganadorId] = (conteo[categoria.ganadorId] ?? 0) + 1;
  }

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

      {votacion.desempateFinal && (
        <BloqueDesempate
          estado={estado}
          empatados={votacion.desempateFinal.empatados}
          votos={votacion.desempateFinal.votos}
          miJugadorId={miJugadorId}
          enviarAccion={enviarAccion}
        />
      )}

      <div className="votacion-categorias">
        {votacion.categorias.map((categoria) => (
          <FilaCategoria
            key={categoria.slot}
            estado={estado}
            categoria={categoria}
            miJugadorId={miJugadorId}
            enviarAccion={enviarAccion}
          />
        ))}
      </div>
    </div>
  );
}
