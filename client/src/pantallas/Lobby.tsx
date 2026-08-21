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

  useEffect(() => {
    const offJugadores = room.onMessage<JugadorLobby[]>('lobby:jugadores', (lista) => {
      setJugadores(lista);
    }) as () => void;
    return offJugadores;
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
    </main>
  );
}
