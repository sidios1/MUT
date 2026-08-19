import { useEffect, useState } from 'react';
import type { Room } from 'colyseus.js';
import type { EstadoSalaMut } from '../colyseus/conectar.js';

interface JugadorLobby {
  sessionId: string;
  nombre: string;
}

interface Props {
  room: Room<EstadoSalaMut>;
  esHost: boolean;
  direccionesLocales: string[];
  puerto: number;
}

export function Lobby({ room, esHost, direccionesLocales, puerto }: Props) {
  const [jugadores, setJugadores] = useState<JugadorLobby[]>([]);
  const [partidaIniciada, setPartidaIniciada] = useState(false);

  useEffect(() => {
    const offJugadores = room.onMessage<JugadorLobby[]>('lobby:jugadores', (lista) => {
      setJugadores(lista);
    }) as () => void;
    const onEstado = (estado: EstadoSalaMut): void => {
      if (estado.estadoRedJson) setPartidaIniciada(true);
    };
    room.onStateChange(onEstado);
    return () => {
      offJugadores();
      room.onStateChange.remove(onEstado);
    };
  }, [room]);

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 32, maxWidth: 420 }}>
      <h1>Conectado, esperando jugadores...</h1>
      {esHost && (
        <p>
          Compartí esto con los demás:{' '}
          {direccionesLocales.length > 0
            ? direccionesLocales.join(' / ')
            : '(sin IP LAN detectada)'}
          :{puerto}
        </p>
      )}
      <ul>
        {jugadores.map((j) => (
          <li key={j.sessionId}>{j.nombre}</li>
        ))}
      </ul>
      {partidaIniciada && <p>Partida iniciada — el tablero llega en una fase futura.</p>}
    </main>
  );
}
