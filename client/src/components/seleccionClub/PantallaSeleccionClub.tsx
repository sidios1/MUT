import { useMemo, useState } from 'react';
import type { Accion, Club } from '@mut/shared';
import type { EstadoRed } from '../../colyseus/estadoRed.js';
import { escudoClubUrl } from '../../tablero/rutasImagenes.js';

interface Props {
  estado: EstadoRed;
  miJugadorId: string;
  enviarAccion: (accion: Accion) => void;
}

/**
 * Sección 8 gap #1: cada jugador elige gratis un club como ficha, en orden
 * de turno — conflictos por el mismo club se resuelven estrictamente por
 * ese orden (quien elige primero se lo queda). `estado.clubesDisponibles`
 * viaja completo por red (207 objetos chicos, sin dato privado) — ver
 * `proyeccion.ts`. Click en un club libre, en mi turno, es la elección
 * final: sin paso de "seleccionar y confirmar" (a diferencia de armado, acá
 * es una sola decisión atómica).
 */
export function PantallaSeleccionClub({ estado, miJugadorId, enviarAccion }: Props) {
  const [filtro, setFiltro] = useState('');

  const jugadorEnTurnoId = estado.ordenAsientos[estado.turnoActualIndex];
  const esMiTurno = jugadorEnTurnoId === miJugadorId;
  const clubesTomados = new Set(
    estado.jugadores.map((j) => j.clubTokenId).filter((id): id is number => id !== null),
  );

  const grupos = useMemo(() => {
    const filtroNormalizado = filtro.trim().toLowerCase();
    const porLiga = new Map<string, Club[]>();
    for (const club of estado.clubesDisponibles) {
      if (filtroNormalizado && !club.nombre.toLowerCase().includes(filtroNormalizado)) continue;
      const lista = porLiga.get(club.liga) ?? [];
      lista.push(club);
      porLiga.set(club.liga, lista);
    }
    return [...porLiga.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [estado.clubesDisponibles, filtro]);

  const elegir = (clubId: number): void => {
    if (!esMiTurno) return;
    enviarAccion({ tipo: 'elegirClub', jugadorId: miJugadorId, clubId });
  };

  return (
    <div className="seleccionclub-panel">
      <div className="armado-encabezado">
        <h3>Elegí tu club</h3>
      </div>
      <p className="pista">
        {esMiTurno
          ? 'Te toca a vos — elegí un club libre.'
          : `Esperando a que ${estado.jugadores.find((j) => j.id === jugadorEnTurnoId)?.nombre ?? '—'} elija su club...`}
      </p>

      <div className="seleccionclub-cuerpo">
        <div className="seleccionclub-columna">
          <input
            type="text"
            className="seleccionclub-filtro"
            placeholder="Buscar club por nombre..."
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          />

          <div className="seleccionclub-grupos">
            {grupos.map(([liga, clubes]) => (
              <div key={liga} className="seleccionclub-liga">
                <h4>{liga}</h4>
                <div className="seleccionclub-grid">
                  {clubes.map((club) => {
                    const tomado = clubesTomados.has(club.id);
                    return (
                      <button
                        key={club.id}
                        type="button"
                        className={`seleccionclub-club${tomado ? ' seleccionclub-club--tomado' : ''}`}
                        disabled={tomado || !esMiTurno}
                        onClick={() => elegir(club.id)}
                        title={club.nombreOficial}
                      >
                        <img
                          className="seleccionclub-escudo"
                          src={escudoClubUrl(club.id)}
                          alt=""
                          loading="lazy"
                        />
                        <span className="seleccionclub-club-nombre">{club.nombre}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="armado-lateral">
          <h4>Jugadores</h4>
          <ul className="armado-listos-lista">
            {estado.ordenAsientos.map((jugadorId) => {
              const jugador = estado.jugadores.find((j) => j.id === jugadorId);
              if (!jugador) return null;
              const club = estado.clubesDisponibles.find((c) => c.id === jugador.clubTokenId);
              return (
                <li
                  key={jugadorId}
                  className={jugador.clubTokenId !== null ? 'armado-listos-item--listo' : ''}
                >
                  <span>
                    {jugador.nombre}
                    {jugadorId === miJugadorId ? ' (vos)' : ''}
                  </span>
                  <span className="armado-listos-check">{club ? club.nombre : '…'}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
