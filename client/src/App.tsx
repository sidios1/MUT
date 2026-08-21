import { useCallback, useEffect, useState } from 'react';
import type { Room } from 'colyseus.js';
import { conectarComoHost, conectarComoInvitado, type EstadoSalaMut } from './colyseus/conectar.js';
import type { EstadoRed } from './colyseus/estadoRed.js';
import { TOTAL_RONDAS_PLACEHOLDER } from './config/constantes.js';
import { Inicio } from './pantallas/Inicio.js';
import { Lobby } from './pantallas/Lobby.js';
import { Tablero } from './pantallas/Tablero.js';

interface EstadoConexion {
  room: Room<EstadoSalaMut>;
  esHost: boolean;
  direccionesLocales: string[];
  puerto: number;
}

function mensajeDeError(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function App() {
  const [conexion, setConexion] = useState<EstadoConexion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [conectando, setConectando] = useState(false);
  const [estadoJuego, setEstadoJuego] = useState<EstadoRed | null>(null);
  const [miJugadorId, setMiJugadorId] = useState<string | null>(null);

  useEffect(() => {
    if (!conexion) return;
    const { room } = conexion;

    const onEstado = (estado: EstadoSalaMut): void => {
      setEstadoJuego(estado.estadoRedJson ? (JSON.parse(estado.estadoRedJson) as EstadoRed) : null);
    };
    room.onStateChange(onEstado);

    const offIdentidad = room.onMessage<{ jugadorId: string }>('identidad', ({ jugadorId }) => {
      setMiJugadorId(jugadorId);
    }) as () => void;

    return () => {
      room.onStateChange.remove(onEstado);
      offIdentidad();
    };
  }, [conexion]);

  const hostear = useCallback(
    async (opts: { nombre: string; cantidadJugadores: number; puerto: number }) => {
      setError(null);
      setConectando(true);
      const resultado = await window.mut.iniciarServidorEmbebido(opts.puerto);
      if (!resultado.ok) {
        setConectando(false);
        setError(resultado.error);
        return;
      }
      try {
        const [direccionesLocales, catalogo] = await Promise.all([
          window.mut.obtenerDireccionesLocales(),
          window.mut.cargarCatalogo(),
        ]);
        const room = await conectarComoHost({
          ip: 'localhost',
          puerto: opts.puerto,
          nombre: opts.nombre,
          cantidadJugadores: opts.cantidadJugadores,
          configuracion: { totalRondas: TOTAL_RONDAS_PLACEHOLDER },
          catalogo,
        });
        setConexion({ room, esHost: true, direccionesLocales, puerto: opts.puerto });
      } catch (err) {
        await window.mut.detenerServidorEmbebido();
        setError(mensajeDeError(err));
      } finally {
        setConectando(false);
      }
    },
    [],
  );

  const unirse = useCallback(async (opts: { nombre: string; ip: string; puerto: number }) => {
    setError(null);
    setConectando(true);
    try {
      const room = await conectarComoInvitado(opts);
      setConexion({ room, esHost: false, direccionesLocales: [], puerto: opts.puerto });
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setConectando(false);
    }
  }, []);

  if (conexion) {
    if (estadoJuego) {
      return <Tablero room={conexion.room} miJugadorId={miJugadorId} />;
    }
    return (
      <Lobby
        room={conexion.room}
        esHost={conexion.esHost}
        direccionesLocales={conexion.direccionesLocales}
        puerto={conexion.puerto}
      />
    );
  }

  return <Inicio error={error} conectando={conectando} onHostear={hostear} onUnirse={unirse} />;
}
